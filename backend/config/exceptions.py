import logging
from rest_framework import status
from rest_framework.response import Response
from rest_framework.views import exception_handler

logger = logging.getLogger("talentlens")


def custom_exception_handler(exc, context):
    response = exception_handler(exc, context)
    if response is not None:
        return Response(
            {
                "success": False,
                "error": {
                    "code": response.status_code,
                    "message": _extract_message(response.data),
                    "details": response.data,
                },
            },
            status=response.status_code,
        )

    logger.exception("Unhandled server exception", exc_info=exc)
    return Response(
        {
            "success": False,
            "error": {
                "code": status.HTTP_500_INTERNAL_SERVER_ERROR,
                "message": "An unexpected server error occurred. Please try again later.",
            },
        },
        status=status.HTTP_500_INTERNAL_SERVER_ERROR,
    )


def _extract_message(data):
    if isinstance(data, dict):
        if "detail" in data:
            return str(data["detail"])
        first_key = next(iter(data), None)
        if first_key:
            val = data[first_key]
            if isinstance(val, list) and val:
                return f"{first_key}: {val[0]}"
            return f"{first_key}: {val}"
    if isinstance(data, list) and data:
        return str(data[0])
    return str(data)
