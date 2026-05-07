class InferenceConfigError(RuntimeError):
    """Raised when inference assets or dependencies are missing."""


class InferenceExecutionError(RuntimeError):
    """Raised when inference execution fails at runtime."""
