"""Generation of Class-Specific Text Prompts (CSTPs) with a Multimodal LLM.

For every class, one reference image and the class name are sent to an MLLM, which
returns normal / abnormal descriptions. The parsed result is cached as JSON:

    {"<class_name>": {"Normal": [20 sentences], "Abnormal": [20 sentences]}, ...}

If the JSON file already exists it is loaded and no API call is made, so the CSTPs
released with this repository can be used without any API key.
"""
import base64
import json
import mimetypes
import os
import shutil
import tempfile
from typing import Any, Dict, List, Optional, Tuple

import cv2
from dotenv import load_dotenv
from PIL import Image
from tenacity import retry, stop_after_attempt, wait_exponential
from tqdm import tqdm

# Open-source MLLMs (Gemma / Qwen) are queried through any OpenAI-compatible endpoint
# (e.g. a local vLLM server or OpenRouter). See .env.example.
OPENAI_COMPATIBLE_PROVIDERS = ("gemma", "qwen")
DEFAULT_OPENAI_COMPATIBLE_BASE_URL = "https://openrouter.ai/api/v1"


class DescriptionGenerator:
    """Generate, parse and cache normal / abnormal CSTPs for each class using an MLLM."""

    def __init__(
        self,
        provider: str,
        LLM_model_name: str,
        domain: str = "industrial",
        num_of_normal: int = 20,
        num_of_abnormal: int = 20,
    ):
        self.provider = provider.lower().strip()
        self.LLM_model_name = LLM_model_name
        self.domain = domain
        self.num_of_normal = num_of_normal
        self.num_of_abnormal = num_of_abnormal
        self.clients: Dict[str, Any] = {}

    # ------------------------------------------------------------------ #
    # API clients (created lazily, only when a CSTP file has to be generated)
    # ------------------------------------------------------------------ #
    def _get_client(self):
        if self.provider in self.clients:
            return self.clients[self.provider]

        load_dotenv(dotenv_path=".env")
        if self.provider == "openai":
            from openai import OpenAI
            api_key = self._require_env("OPENAI_API_KEY")
            client = OpenAI(api_key=api_key, organization=os.getenv("OPENAI_ORG_ID"))
        elif self.provider == "anthropic":
            import anthropic
            client = anthropic.Anthropic(api_key=self._require_env("ANTHROPIC_API_KEY"))
        elif self.provider == "google":
            from google import genai
            client = genai.Client(api_key=self._require_env("GOOGLE_API_KEY"))
        elif self.provider in OPENAI_COMPATIBLE_PROVIDERS:
            from openai import OpenAI
            client = OpenAI(
                api_key=self._require_env("OPENAI_COMPATIBLE_API_KEY"),
                base_url=os.getenv("OPENAI_COMPATIBLE_BASE_URL", DEFAULT_OPENAI_COMPATIBLE_BASE_URL),
            )
        else:
            raise ValueError(f"Unsupported provider: {self.provider}")

        self.clients[self.provider] = client
        return client

    @staticmethod
    def _require_env(name: str) -> str:
        value = os.getenv(name)
        if not value:
            raise EnvironmentError(
                f"{name} is not set. Add it to .env (see .env.example) or use the released CSTP files "
                f"in text_descriptions/ so that no API call is needed."
            )
        return value

    # ------------------------------------------------------------------ #
    # Prompt
    # ------------------------------------------------------------------ #
    def _get_prompt(self, cls_name: str, request_normal: int = 20, request_abnormal: int = 20) -> str:
        return f"""
        You are a specialist description writer whose sole task is to craft precise, concrete normal and abnormal sentences for the provided class in an {self.domain} context, enabling a anomaly-detection model.

        Your task - produce {request_normal + request_abnormal} concise English descriptions in total ({request_normal} normal and {request_abnormal} abnormal) that reflect realistic {self.domain}-domain visual scenarios, obeying all rules below.

        1. Each description is a single, present-tense sentence of 6-12 words that begins with ‘The {cls_name}’, explicitly including the class name.”.”.
        2. You must use general knowledge of the class “{cls_name}” and carefully inspect the provided class image. If the class name contains digits or has no clear meaning, rely entirely on the image.
        3. Remain purely visual and descriptive—no explanatory phrases like “this is abnormal because…”.
        4. Structure the output with the exact headings `[Normal]` and `[Abnormal]`. List each description on a new line under the appropriate heading.
        """

    @staticmethod
    def _split_prompt(full_prompt: str) -> Tuple[str, str]:
        """Split the prompt into a system prompt (role) and a user prompt (task + rules)."""
        parts = full_prompt.split("Your task -", 1)
        system_prompt = parts[0].strip()
        user_prompt = "Your task -" + parts[1].strip()
        return system_prompt, user_prompt

    def _parse_text_to_json(self, text_blob: str) -> Dict[str, List[str]]:
        """Parse the `[Normal]` / `[Abnormal]` sections and keep the first N sentences of each."""
        descriptions = {"Normal": [], "Abnormal": []}
        current_section = None
        for line in text_blob.strip().split('\n'):
            line = line.strip()
            if not line:
                continue
            if line.lower() == '[normal]':
                current_section = "Normal"
                continue
            elif line.lower() == '[abnormal]':
                current_section = "Abnormal"
                continue

            if current_section == "Normal" and len(descriptions["Normal"]) < self.num_of_normal:
                descriptions["Normal"].append(line)
            elif current_section == "Abnormal" and len(descriptions["Abnormal"]) < self.num_of_abnormal:
                descriptions["Abnormal"].append(line)
        return descriptions

    # ------------------------------------------------------------------ #
    # MLLM call
    # ------------------------------------------------------------------ #
    @staticmethod
    def _encode_image(image_path: str) -> str:
        with open(image_path, "rb") as image_file:
            return base64.b64encode(image_file.read()).decode("utf-8")

    @staticmethod
    def _mime_type(image_path: str) -> str:
        mime, _ = mimetypes.guess_type(image_path)
        return mime or "image/png"

    @retry(stop=stop_after_attempt(3), wait=wait_exponential(multiplier=1, min=2, max=10))
    def _generate_with_provider(self, image_path: str, system_prompt: str, user_prompt: str) -> Optional[str]:
        """Call the MLLM with one reference image and return the raw text response."""
        client = self._get_client()
        mime = self._mime_type(image_path)
        base64_image = self._encode_image(image_path)

        if self.provider == "openai" or self.provider in OPENAI_COMPATIBLE_PROVIDERS:
            model_id = self.LLM_model_name
            if self.provider in OPENAI_COMPATIBLE_PROVIDERS:
                # The cache directory uses LLM_model_name; the endpoint may expect a different id
                # (e.g. "google/gemma-..." on OpenRouter).
                model_id = os.getenv("OPENAI_COMPATIBLE_MODEL", self.LLM_model_name)
            kwargs = dict(
                model=model_id,
                messages=[
                    {"role": "system", "content": system_prompt},
                    {
                        "role": "user",
                        "content": [
                            {"type": "text", "text": user_prompt},
                            {"type": "image_url", "image_url": {"url": f"data:{mime};base64,{base64_image}"}},
                        ],
                    },
                ],
            )
            if self.provider == "openai":
                kwargs["max_completion_tokens"] = 128000
            response = client.chat.completions.create(**kwargs)
            return response.choices[0].message.content

        if self.provider == "anthropic":
            response = client.messages.create(
                model=self.LLM_model_name,
                max_tokens=8192,
                system=system_prompt,
                messages=[
                    {
                        "role": "user",
                        "content": [
                            {"type": "image", "source": {"type": "base64", "media_type": mime, "data": base64_image}},
                            {"type": "text", "text": user_prompt},
                        ],
                    }
                ],
            )
            return response.content[0].text

        if self.provider == "google":
            from google.genai import types
            with open(image_path, 'rb') as f:
                image_bytes = f.read()
            response = client.models.generate_content(
                model=self.LLM_model_name,
                config=types.GenerateContentConfig(system_instruction=system_prompt),
                contents=[types.Part.from_bytes(data=image_bytes, mime_type=mime), user_prompt],
            )
            return response.text

        raise ValueError(f"Unsupported provider: {self.provider}")

    @staticmethod
    def _to_api_compatible_image(image_path: str, tmp_dir: str) -> Optional[str]:
        """Convert BMP / TIFF images (not accepted by most MLLM APIs) to PNG / JPEG in ``tmp_dir``."""
        lower = image_path.lower()
        stem = os.path.splitext(os.path.basename(image_path))[0]
        if lower.endswith('.bmp'):
            out_path = os.path.join(tmp_dir, stem + '.png')
            with Image.open(image_path) as img:
                img.save(out_path, 'PNG')
            return out_path
        if lower.endswith(('.tif', '.tiff')):
            out_path = os.path.join(tmp_dir, stem + '.jpg')
            img_array = cv2.imread(image_path)
            if img_array is None:
                print(f"Error: cannot read TIFF file with OpenCV: {image_path}")
                return None
            cv2.imwrite(out_path, img_array)
            return out_path
        return image_path

    # ------------------------------------------------------------------ #
    # Public API
    # ------------------------------------------------------------------ #
    def generate_all(self, reference_image_paths: Dict[str, str], description_path: str) -> Dict[str, Any]:
        """Load the cached CSTPs at ``description_path`` or generate them for every class.

        Args:
            reference_image_paths: {class_name: path of the single reference image}.
            description_path: JSON file used as cache.
        """
        if os.path.exists(description_path):
            with open(description_path, 'r', encoding='utf-8') as f:
                descriptions = json.load(f)
            print(f"Loaded CSTPs for {len(descriptions)} classes from: {description_path}")
            return descriptions

        os.makedirs(os.path.dirname(description_path), exist_ok=True)
        print(f"No CSTP file found at {description_path}. Generating with {self.provider}/{self.LLM_model_name}.")
        final_descriptions = {}
        tmp_dir = tempfile.mkdtemp(prefix="zsas_cstp_")
        try:
            with tqdm(total=len(reference_image_paths), desc="Initializing...") as progress_bar:
                for cls_name, original_image_path in reference_image_paths.items():
                    progress_bar.set_description(f"Generating for {cls_name}")
                    api_image_path = self._to_api_compatible_image(original_image_path, tmp_dir)
                    if api_image_path is None:
                        progress_bar.update(1)
                        continue

                    # Request 20% more sentences than needed so that each section has enough lines.
                    request_normal = int(self.num_of_normal * 1.2)
                    request_abnormal = int(self.num_of_abnormal * 1.2)
                    system_prompt, user_prompt = self._split_prompt(
                        self._get_prompt(cls_name, request_normal, request_abnormal))

                    text_description = None
                    try:
                        text_description = self._generate_with_provider(api_image_path, system_prompt, user_prompt)
                    except Exception as e:
                        print(f"All retry attempts failed for class '{cls_name}'. Final error: {e}")

                    if text_description:
                        final_descriptions[cls_name] = self._parse_text_to_json(text_description)
                    else:
                        print(f"Failed to generate CSTPs for {cls_name}")
                    progress_bar.update(1)
        finally:
            shutil.rmtree(tmp_dir, ignore_errors=True)

        missing = [c for c in reference_image_paths if c not in final_descriptions]
        if missing:
            raise RuntimeError(f"CSTP generation failed for classes {missing}; nothing was cached.")

        with open(description_path, 'w', encoding='utf-8') as f:
            json.dump(final_descriptions, f, indent=4, ensure_ascii=False)
        return final_descriptions
