from allauth.account.adapter import DefaultAccountAdapter
from allauth.core.exceptions import ImmediateHttpResponse
from allauth.socialaccount.adapter import DefaultSocialAccountAdapter
from django.http import JsonResponse


class VisionClassAccountAdapter(DefaultAccountAdapter):
    def save_user(self, request, user, form, commit=True):
        user = super().save_user(request, user, form, commit=False)
        if user.email:
            user.username = user.email
        if commit:
            user.save()
        return user


class VisionClassSocialAccountAdapter(DefaultSocialAccountAdapter):
    def populate_user(self, request, sociallogin, data):
        user = super().populate_user(request, sociallogin, data)
        if user.email:
            user.username = user.email
        return user

    def pre_social_login(self, request, sociallogin):
        if sociallogin.account.provider != "google":
            return
        verified_emails = {
            address.email.strip().casefold()
            for address in sociallogin.email_addresses
            if address.verified
        }
        user = sociallogin.user
        if not user.is_active or user.email.strip().casefold() not in verified_emails:
            raise ImmediateHttpResponse(JsonResponse(
                {"detail": "Usa una cuenta de Google con el correo vigente en AtenDynex."},
                status=403,
            ))
