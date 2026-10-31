"""
LIA-REELMAKER - Local model import authorization.

The secret remains in backend process memory.
Do not expose it through an unauthenticated HTTP endpoint.
"""

import secrets


class ModelImportAuthService:
    _token = secrets.token_urlsafe(48)

    @classmethod
    def verify(cls, candidate):
        if not isinstance(candidate, str):
            return False

        if not candidate:
            return False

        return secrets.compare_digest(
            candidate,
            cls._token,
        )

    @classmethod
    def rotate(cls):
        cls._token = secrets.token_urlsafe(48)

    @classmethod
    def get_token_for_trusted_launcher(cls):
        """
        Only for future trusted launcher integration.

        Never return this value from a public API.
        """
        return cls._token
