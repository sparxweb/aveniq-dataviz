"""
Aveniq DataViz — Enterprise Cryptographic Dataset Storage Service
A&W Pvt. Ltd.

Ensures raw datasets are stored securely in isolated private filesystem / object storage,
never using original user filenames (UUID mapping), computing SHA-256 checksums,
and guaranteeing data integrity against bit rot or upload corruption.
"""

import hashlib
import logging
import os
import time
import uuid
from typing import Any

from config import settings

logger = logging.getLogger(__name__)


def compute_sha256(data: bytes) -> str:
    """Computes SHA-256 hex digest for binary data."""
    return hashlib.sha256(data).hexdigest()


def get_file_extension(filename: str) -> str:
    """Extracts lowercased file extension including dot (e.g. '.csv', '.xlsx')."""
    if not filename:
        return ".dat"
    parts = os.path.splitext(filename)
    if len(parts) > 1 and parts[1]:
        return parts[1].lower()
    return ".dat"


class StorageService:
    """
    Enterprise File Storage Manager for Raw Datasets.
    """

    @classmethod
    def get_storage_dir(cls) -> str:
        """Returns verified absolute storage directory path."""
        storage_dir = getattr(settings, "STORAGE_DIR", os.path.join(os.getcwd(), "uploads"))
        os.makedirs(storage_dir, exist_ok=True)
        return os.path.abspath(storage_dir)

    @classmethod
    def save_dataset_file(
        cls,
        file_bytes: bytes,
        original_filename: str,
        expected_checksum: str | None = None
    ) -> dict[str, Any]:
        """
        Stores an uploaded dataset file under a cryptographic UUID filename with SHA-256 deduplication.
        If an identical payload already exists on disk, reuses the existing storage path (Single-Instance Storage).

        Returns metadata dictionary containing:
        - dataset_uuid: unique identifier
        - internal_filename: e.g. 'c7845f39-acde-4e12-9af4-6dcb4d51.xlsx'
        - storage_path: absolute filesystem path
        - file_size: exact byte size
        - sha256_checksum: hex digest
        - extension: '.xlsx', '.csv', etc.
        - deduplicated: bool
        """
        if not file_bytes:
            raise ValueError("Cannot persist empty file payload.")

        # Compute SHA-256
        actual_checksum = compute_sha256(file_bytes)
        if expected_checksum and expected_checksum.lower() != actual_checksum.lower():
            logger.error("Checksum mismatch on upload! Expected=%s, Actual=%s", expected_checksum, actual_checksum)
            raise ValueError("Data integrity verification failed: Checksum mismatch.")

        ext = get_file_extension(original_filename)
        dataset_uuid = str(uuid.uuid4())
        storage_dir = cls.get_storage_dir()

        # Deduplication check: inspect existing files in storage_dir for identical SHA-256
        try:
            for fname in os.listdir(storage_dir):
                fpath = os.path.join(storage_dir, fname)
                if (
                    os.path.isfile(fpath)
                    and not fname.endswith(".tmp")
                    and os.path.getsize(fpath) == len(file_bytes)
                    and cls.verify_file_integrity(fpath, actual_checksum)
                ):
                    logger.info("Deduplication matched existing storage file: %s (sha256=%s)", fname, actual_checksum)
                    return {
                        "dataset_uuid": dataset_uuid,
                        "internal_filename": fname,
                        "storage_path": fpath,
                        "file_size": len(file_bytes),
                        "sha256_checksum": actual_checksum,
                        "extension": ext,
                        "deduplicated": True,
                    }
        except OSError as scan_err:
            logger.warning("Storage deduplication scan note: %s", scan_err)

        # New unique binary write with self-recovery retry
        internal_filename = f"{dataset_uuid}{ext}"
        storage_path = os.path.join(storage_dir, internal_filename)
        temp_path = f"{storage_path}.tmp"

        write_success = False
        last_write_err = None
        for write_attempt in range(1, 4):
            try:
                with open(temp_path, "wb") as f:
                    f.write(file_bytes)
                if os.path.exists(storage_path):
                    os.remove(storage_path)
                os.rename(temp_path, storage_path)
                write_success = True
                break
            except OSError as e:
                last_write_err = e
                logger.warning(
                    "[Storage Recovery] Write attempt %d/3 failed for %s: %s. Retrying...",
                    write_attempt, internal_filename, e
                )
                time.sleep(0.3 * write_attempt)
                if os.path.exists(temp_path):
                    try:
                        os.remove(temp_path)
                    except OSError:
                        pass

        if not write_success:
            logger.error("Failed to write dataset to storage after 3 attempts: %s", last_write_err)
            raise OSError(f"Storage volume write failure: {last_write_err}")

        logger.info(
            "Persisted dataset: internal_name=%s original=%s size=%d sha256=%s",
            internal_filename, original_filename, len(file_bytes), actual_checksum
        )

        return {
            "dataset_uuid": dataset_uuid,
            "internal_filename": internal_filename,
            "storage_path": storage_path,
            "file_size": len(file_bytes),
            "sha256_checksum": actual_checksum,
            "extension": ext,
            "deduplicated": False,
        }

    @classmethod
    def read_dataset_file(cls, storage_path: str) -> bytes:
        """
        Reads and returns raw bytes from storage with existence check.
        """
        if not storage_path or not os.path.exists(storage_path):
            raise FileNotFoundError(f"Storage path does not exist: {storage_path}")
        with open(storage_path, "rb") as f:
            return f.read()

    @classmethod
    def verify_file_integrity(cls, storage_path: str, expected_checksum: str) -> bool:
        """
        Verifies that file exists on disk and its SHA-256 matches expected checksum.
        """
        if not storage_path or not os.path.exists(storage_path):
            return False
        try:
            with open(storage_path, "rb") as f:
                data = f.read()
            return compute_sha256(data).lower() == expected_checksum.lower()
        except OSError as e:
            logger.error("Error verifying checksum for %s: %s", storage_path, e)
            return False

    @classmethod
    def delete_dataset_file(cls, storage_path: str) -> bool:
        """
        Safely deletes dataset file from storage.
        """
        if storage_path and os.path.exists(storage_path):
            try:
                os.remove(storage_path)
                logger.info("Deleted dataset storage file: %s", storage_path)
                return True
            except OSError as e:
                logger.error("Failed to delete storage file %s: %s", storage_path, e)
                return False
        return False

    @classmethod
    def cleanup_orphaned_files(cls, active_storage_paths: list[str]) -> dict[str, Any]:
        """
        Scans storage directory and removes any files not referenced by active datasets.
        """
        storage_dir = cls.get_storage_dir()
        active_set = {os.path.abspath(p) for p in active_storage_paths if p}
        orphaned_deleted = 0
        bytes_freed = 0

        try:
            for fname in os.listdir(storage_dir):
                if fname.startswith("."):
                    continue
                fpath = os.path.abspath(os.path.join(storage_dir, fname))
                if os.path.isfile(fpath) and fpath not in active_set:
                    try:
                        sz = os.path.getsize(fpath)
                        os.remove(fpath)
                        orphaned_deleted += 1
                        bytes_freed += sz
                        logger.info("Purged orphaned storage file: %s (%d bytes)", fname, sz)
                    except OSError as del_err:
                        logger.warning("Failed to purge orphaned file %s: %s", fname, del_err)
        except OSError as e:
            logger.error("Error running orphaned files cleanup: %s", e)

        return {
            "orphaned_deleted": orphaned_deleted,
            "bytes_freed": bytes_freed
        }
