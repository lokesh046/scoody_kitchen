from fastapi import Depends, HTTPException, status, Header, Request
from sqlalchemy.orm import Session

import jwt
from jwt.exceptions import InvalidTokenError
from sqlalchemy import select


from app.core.config import settings
from app.core.database import get_db
from app.models.user import User

from typing import Callable

from app.models.enums import UserRole



def get_current_user(request: Request, db: Session = Depends(get_db)):
    token = request.cookies.get("access_token")
    
    # Fallback to Authorization Header if cookie is blocked or missing
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header.split(" ")[1]

    if not token:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Authentication required. Please log in.",
        )

    # Check if token is blacklisted in Redis (revoked on logout)
    from app.core.security import hash_token
    from app.core.token_revocation import is_access_token_revoked
    token_hash = hash_token(token)
    if is_access_token_revoked(token_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token has been revoked. Please log in again.",
        )

    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms= [settings.JWT_ALGORITHM]
        )

        user_id = payload.get("sub")
        token_type = payload.get("type")

        if user_id is None:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
            detail = "Invalid token")


        if token_type != "access":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED,
            detail = " Invalid access token")

    except InvalidTokenError:
        raise HTTPException(
            status_code= status.HTTP_401_UNAUTHORIZED,
            detail = "Invalid Token"
        )


    user  = db.get(User,int(user_id))

    if user is None:
        raise HTTPException(
            status_code= status.HTTP_404_NOT_FOUND,
            detail = "User not Found"
        )   

    if not user.is_active:
        raise HTTPException(
            status_code= status.HTTP_403_FORBIDDEN,
            detail = "User account is inactive"
        )

    if user.deletion_scheduled_for is not None:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="This account is scheduled for deletion. Sign in again to cancel the deletion.",
        )


    return user     
    
def require_role(required_role: UserRole) -> Callable:
    def role_checker(
        current_user: User = Depends(get_current_user),
    ) -> User:

        if current_user.role != required_role:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource",
            )

        return current_user

    return role_checker


def require_roles(*required_roles: UserRole) -> Callable:
    def role_checker(
        current_user: User = Depends(get_current_user),
    ) -> User:

        if current_user.role not in required_roles:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="You do not have permission to access this resource",
            )

        return current_user

    return role_checker


require_admin = require_role(UserRole.ADMIN)
require_doctor = require_roles(UserRole.DOCTOR, UserRole.ADMIN)



def verify_internal_service(x_internal_api_key: str = Header(...)) -> None:
    """Authenticates a trusted internal caller (e.g. pet-platform-mcp-server) using short-lived JWTs."""
    try:
        unverified_payload = jwt.decode(
            x_internal_api_key,
            options={"verify_signature": False},
        )
        issuer = unverified_payload.get("iss")
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal service credential payload.",
        )

    if issuer == "pet-platform-mcp-server":
        secret_key = settings.MCP_INTERNAL_SECRET or settings.INTERNAL_SERVICE_API_KEY
    elif issuer == "chatbot-service":
        secret_key = settings.CHATBOT_INTERNAL_SECRET or settings.INTERNAL_SERVICE_API_KEY
    else:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal service issuer.",
        )

    if not secret_key:
        # Fail closed: an unconfigured key must never silently grant access.
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="Internal service authentication is not configured.",
        )

    try:
        jwt.decode(
            x_internal_api_key,
            secret_key,
            algorithms=["HS256"],
        )
    except jwt.ExpiredSignatureError:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Internal service credential has expired.",
        )
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Invalid internal service credential signature.",
        )


def get_optional_role(request: Request) -> str | None:
    """The signed-in visitor's role read from their access token, or None -- with no database lookup.

    Public pages (products, categories) only need to know whether the visitor is an admin, to
    decide whether to show hidden products. Looking the user up in the database for that wakes
    the Neon compute on every signed-in click even when the page itself is cached. The signed
    token already carries the role, so use that. A role change or deactivation takes effect when
    the token expires; the only privilege here is seeing inactive products, so that is acceptable.
    Protected endpoints still use get_current_user, which checks the database.
    """
    token = request.cookies.get("access_token")
    if not token:
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[7:]
        else:
            return None

    from app.core.security import hash_token
    from app.core.token_revocation import is_access_token_revoked
    if is_access_token_revoked(hash_token(token)):
        return None
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
    except Exception:
        return None
    if payload.get("type") != "access" or payload.get("sub") is None:
        return None
    return payload.get("role")


def get_current_user_optional(request: Request, db: Session = Depends(get_db)) -> User | None:
    token = request.cookies.get("access_token")
    if not token:
        # Check authorization header as fallback
        auth_header = request.headers.get("Authorization")
        if auth_header and auth_header.startswith("Bearer "):
            token = auth_header[7:]
        else:
            return None

    from app.core.security import hash_token
    from app.core.token_revocation import is_access_token_revoked
    token_hash = hash_token(token)
    if is_access_token_revoked(token_hash):
        return None

    try:
        payload = jwt.decode(
            token,
            settings.JWT_SECRET_KEY,
            algorithms=[settings.JWT_ALGORITHM]
        )
        user_id = payload.get("sub")
        token_type = payload.get("type")
        if user_id is None or token_type != "access":
            return None
    except Exception:
        return None

    user = db.get(User, int(user_id))
    if user is None or not user.is_active or user.deletion_scheduled_for is not None:
        return None

    return user