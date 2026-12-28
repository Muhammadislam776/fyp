import os


FREE_EMAIL_DOMAINS = frozenset(
    {
        "gmail.com",
        "googlemail.com",
        "yahoo.com",
        "outlook.com",
        "hotmail.com",
        "live.com",
        "icloud.com",
        "proton.me",
        "protonmail.com",
        "aol.com",
        "gmx.com",
        "mail.com",
        "yandex.com",
        "zoho.com",
    }
)


def _domain_matches(domain: str, allowed_domain: str) -> bool:
    return domain == allowed_domain or domain.endswith(f".{allowed_domain}")


def is_company_email(email: str) -> bool:
    if not email or "@" not in email:
        return False
    domain = email.rsplit("@", 1)[1].strip().lower().rstrip(".")
    allowed_domains = {
        item.strip().lower().lstrip("@").rstrip(".")
        for item in os.getenv("RECRUITER_ALLOWED_DOMAINS", "").split(",")
        if item.strip()
    }
    if allowed_domains:
        return any(_domain_matches(domain, allowed) for allowed in allowed_domains)
    return not any(_domain_matches(domain, free_domain) for free_domain in FREE_EMAIL_DOMAINS)
