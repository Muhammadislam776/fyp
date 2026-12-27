from django.conf import settings
from rest_framework_simplejwt.authentication import JWTAuthentication


class CookieJWTAuthentication(JWTAuthentication):
    """
    Authenticate requests using Authorization: Bearer <token> or the HttpOnly
    access token cookie (`smarthire_access`).
    """

    def authenticate(self, request):
        header = self.get_header(request)
        if header is not None:
            raw_token = self.get_raw_token(header)
            if raw_token is not None:
                validated_token = self.get_validated_token(raw_token)
                return self.get_user(validated_token), validated_token

        cookie_name = getattr(settings, "JWT_ACCESS_COOKIE_NAME", "smarthire_access")
        raw_cookie = request.COOKIES.get(cookie_name)
        if not raw_cookie:
            return None

        validated_token = self.get_validated_token(raw_cookie)
        return self.get_user(validated_token), validated_token
