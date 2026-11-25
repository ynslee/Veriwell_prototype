"""Analysis extension point. Upload never calls an analysis backend inline."""

from dataclasses import dataclass
from typing import Protocol

from images.models import Image


@dataclass(frozen=True)
class AnalysisResult:
    backend: str
    payload: dict[str, object]


class ImageAnalyzer(Protocol):
    def analyze(self, image: Image) -> AnalysisResult: ...


def analyze(image: Image) -> AnalysisResult:
    raise NotImplementedError("No image analysis backend is configured.")
