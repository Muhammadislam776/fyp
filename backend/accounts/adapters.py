from typing import Any

from django.contrib.auth.base_user import AbstractBaseUser
from allauth.headless.adapter import DefaultHeadlessAdapter
from allauth.core.exceptions import ImmediateHttpResponse
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from allauth.socialaccount.helpers import render_authentication_error
from allauth.socialaccount.providers.base import AuthError


class HeadlessAdapter(DefaultHeadlessAdapter):
    def serialize_user(self, user: AbstractBaseUser) -> dict[str, Any]:
        data = super().serialize_user(user)
        data["role"] = getattr(user, "role", None)
        return data


class VerifiedSocialAccountAdapter(DefaultSocialAccountAdapter):
    def save_user(self, request, sociallogin, form=None):
        user = super().save_user(request, sociallogin, form)
        if not user.full_name:
            extra_data = sociallogin.account.extra_data
            user.full_name = (
                extra_data.get("name")
                or " ".join(
                    part
                    for part in (
                        extra_data.get("given_name"),
                        extra_data.get("family_name"),
                    )
                    if part
                )
                or user.email.split("@", 1)[0]
            )
            user.save(update_fields=["full_name"])
        return user

    def pre_social_login(self, request, sociallogin):
        email_addresses = sociallogin.email_addresses
        provider_id = sociallogin.account.provider

        if provider_id == "linkedin_oauth2" and email_addresses:
            # LinkedIn's authenticated email endpoint only returns member email data.
            for email_address in email_addresses:
                email_address.verified = True

        if not any(email_address.verified for email_address in email_addresses):
            response = render_authentication_error(
                request,
                provider=sociallogin.account.get_provider(request),
                error=AuthError.UNKNOWN,
                exception=ValueError(
                    "A verified email address is required for social sign-in."
                ),
            )
            raise ImmediateHttpResponse(response)
