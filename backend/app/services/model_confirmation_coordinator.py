from __future__ import annotations

import threading
from typing import Callable

from backend.app.services.model_approval_service import (
    ModelApprovalService,
)
from backend.app.services.windows_confirmation_service import (
    ConfirmationRequest,
    WindowsConfirmationService,
)


class ModelConfirmationCoordinator:
    """Coordinador local; no expone endpoints HTTP."""

    def __init__(
        self,
        approval_service: ModelApprovalService | None = None,
    ):
        self._approvals = (
            approval_service
            if approval_service is not None
            else ModelApprovalService()
        )

        # Solo una confirmacion activa por coordinador.
        self._dialog_lock = threading.Lock()

    def authorize(
        self,
        filename: str,
        category: str,
        destination: str,
        sha256: str,
        dialog: Callable[[str, str], int] | None = None,
    ) -> bool:

        # Rechazar solicitudes simultaneas.
        if not self._dialog_lock.acquire(blocking=False):
            return False

        try:
            request = self._approvals.create(
                filename=filename,
                category=category,
                destination=destination,
                sha256=sha256,
            )

            confirmation = ConfirmationRequest(
                filename=request.filename,
                category=request.category,
                destination=(
                    request.destination
                    + " | SHA-256: "
                    + request.sha256
                ),
            )

            try:
                approved = WindowsConfirmationService.confirm(
                    confirmation,
                    dialog=dialog,
                )
            except Exception:
                self._approvals.resolve(
                    request.request_id,
                    approved=False,
                )
                return False

            if not approved:
                self._approvals.resolve(
                    request.request_id,
                    approved=False,
                )
                return False

            if not self._approvals.resolve(
                request.request_id,
                approved=True,
            ):
                return False

            return self._approvals.consume(
                request.request_id,
                filename=filename,
                category=category,
                destination=destination,
                sha256=sha256,
            )

        finally:
            self._dialog_lock.release()
