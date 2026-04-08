from enum import Enum


class RoleEnum(str, Enum):
    admin = "admin"
    user = "user"


class TaskStatus(str, Enum):
    pending = "pending"
    running = "running"
    success = "success"
    failed = "failed"
