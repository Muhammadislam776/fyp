from django.conf import settings


def set_auth_cookies(response, access_token: str, refresh_token: str | None = None) -> None:
    is_prod = not settings.DEBUG
    samesite = "None" if is_prod else "Lax"
    access_cookie = getattr(settings, "JWT_ACCESS_COOKIE_NAME", "smarthire_access")
    refresh_cookie = getattr(settings, "JWT_REFRESH_COOKIE_NAME", "smarthire_refresh")

    access_max_age = int(settings.SIMPLE_JWT["ACCESS_TOKEN_LIFETIME"].total_seconds())
    refresh_max_age = int(settings.SIMPLE_JWT["REFRESH_TOKEN_LIFETIME"].total_seconds())

    response.set_cookie(
        key=access_cookie,
        value=access_token,
        max_age=access_max_age,
        httponly=True,
        secure=is_prod,
        samesite=samesite,
        path="/",
    )
    if refresh_token:
        response.set_cookie(
            key=refresh_cookie,
            value=refresh_token,
            max_age=refresh_max_age,
            httponly=True,
            secure=is_prod,
            samesite=samesite,
            path="/",
        )


def clear_auth_cookies(response) -> None:
    access_cookie = getattr(settings, "JWT_ACCESS_COOKIE_NAME", "smarthire_access")
    refresh_cookie = getattr(settings, "JWT_REFRESH_COOKIE_NAME", "smarthire_refresh")
    response.delete_cookie(access_cookie, path="/")
    response.delete_cookie(refresh_cookie, path="/")
