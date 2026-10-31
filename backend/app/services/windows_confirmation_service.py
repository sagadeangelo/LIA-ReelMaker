from __future__ import annotations

import ctypes
import os
from dataclasses import dataclass
from typing import Callable


@dataclass(frozen=True)
class ConfirmationRequest:
    filename: str
    category: str
    destination: str


class WindowsConfirmationService:
    """Confirmacion local; no constituye autorizacion HTTP."""

    IDOK = 1
    IDCANCEL = 2

    @staticmethod
    def _native_dialog(title: str, message: str) -> int:
        if os.name != "nt":
            raise RuntimeError("Windows requerido")

        user32 = ctypes.WinDLL(
            "user32",
            use_last_error=True,
        )

        user32.MessageBoxW.argtypes = [
            ctypes.c_void_p,
            ctypes.c_wchar_p,
            ctypes.c_wchar_p,
            ctypes.c_uint,
        ]
        user32.MessageBoxW.restype = ctypes.c_int

        # OK/Cancel + icono de advertencia + primer plano.
        flags = 0x00000001 | 0x00000030 | 0x00010000

        result = user32.MessageBoxW(
            None,
            message,
            title,
            flags,
        )

        if result == 0:
            raise ctypes.WinError(ctypes.get_last_error())

        return result

    @classmethod
    def confirm(
        cls,
        request: ConfirmationRequest,
        dialog: Callable[[str, str], int] | None = None,
    ) -> bool:
        for field in (
            request.filename,
            request.category,
            request.destination,
        ):
            if (
                not isinstance(field, str)
                or not field.strip()
                or len(field) > 1024
                or any(ord(c) < 32 for c in field)
            ):
                raise ValueError(
                    "Datos de confirmacion invalidos"
                )

        title = "LIA-REELMAKER - Confirmar importacion"

        message = (
            "SOLICITUD DE IMPORTACION\n\n"
            f"Archivo: {request.filename}\n"
            f"Categoria: {request.category}\n"
            f"Destino: {request.destination}\n\n"
            "Aceptar = aprobar\n"
            "Cancelar = rechazar"
        )

        show_dialog = dialog or cls._native_dialog
        result = show_dialog(title, message)

        # Cualquier respuesta distinta de OK se rechaza.
        return result == cls.IDOK
