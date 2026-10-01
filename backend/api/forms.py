import logging
import uuid
from typing import Optional

from database import ContactSubmission, FeedbackSubmission, get_db
from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException
from pydantic import BaseModel, EmailStr, Field
from services.email_service import (
    send_contact_form_notification,
    send_feedback_notification,
    send_privacy_request_notification,
    send_security_disclosure_notification,
    send_talent_application_notification,
)
from sqlalchemy.orm import Session

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/forms", tags=["forms"])

class ContactRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    subject: str = Field(..., min_length=2, max_length=150)
    message: str = Field(..., min_length=10, max_length=5000)

class TalentRequest(BaseModel):
    name: str = Field(..., min_length=2, max_length=100)
    email: EmailStr
    role: str = Field(..., min_length=2, max_length=100)
    experience: str
    portfolio_url: str | None = None
    linkedin_url: str | None = None
    github_url: str | None = None
    introduction: str = Field(..., min_length=20, max_length=5000)

class FeedbackRequest(BaseModel):
    user_name: str | None = Field(None, max_length=100)
    name: str | None = Field(None, max_length=100)
    user_email: str | None = None
    email: str | None = None
    rating: int = Field(..., ge=1, le=5)
    category: str = Field(..., min_length=2, max_length=50)
    feedback_text: str | None = Field(None, max_length=5000)
    message: str | None = Field(None, max_length=5000)

class SupportTicketRequest(BaseModel):
    user_name: str = Field(..., min_length=2, max_length=100)
    user_email: EmailStr
    subject: str = Field(..., min_length=2, max_length=150)
    message: str = Field(..., min_length=10, max_length=5000)
    priority: str | None = Field("medium", description="low, medium, high, urgent")

class PrivacyRequest(BaseModel):
    name: str
    email: EmailStr
    request_type: str
    details: str

class SecurityDisclosureRequest(BaseModel):
    reporter_name: str
    email: EmailStr
    severity: str
    target_component: str
    description: str

@router.post("/contact")
def submit_contact_form(request: ContactRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    rid = str(uuid.uuid4())[:8]
    logger.info("[%s] Contact form submission from name=%s email=%s subject=%s", rid, request.name, request.email, request.subject)
    
    # Save to database
    submission = ContactSubmission(
        id=str(uuid.uuid4()),
        name=request.name.strip(),
        email=request.email.lower().strip(),
        subject=request.subject.strip(),
        message=request.message.strip(),
        category="contact",
    )
    db.add(submission)
    db.commit()
    
    # Offload email notification to background task
    background_tasks.add_task(
        send_contact_form_notification,
        name=request.name,
        email=request.email,
        subject=request.subject,
        message=request.message,
        request_id=rid,
    )
    
    return {
        "success": True,
        "message": "Thank you for reaching out! We have received your message and will get back to you shortly."
    }

@router.post("/talent")
def submit_talent_form(request: TalentRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    rid = str(uuid.uuid4())[:8]
    logger.info("[%s] Talent form submission from name=%s email=%s role=%s experience=%s", rid, request.name, request.email, request.role, request.experience)
    
    # Save to unified contact_submissions table (category='talent')
    submission = ContactSubmission(
        id=str(uuid.uuid4()),
        name=request.name.strip(),
        email=request.email.lower().strip(),
        subject=f"Talent Network Application: {request.role.strip()}",
        message=request.introduction.strip(),
        category="talent",
        metadata_json={
            "role": request.role.strip(),
            "experience": request.experience.strip(),
            "portfolio_url": request.portfolio_url.strip() if request.portfolio_url else None,
            "linkedin_url": request.linkedin_url.strip() if request.linkedin_url else None,
            "github_url": request.github_url.strip() if request.github_url else None,
        }
    )
    db.add(submission)
    db.commit()
    
    # Offload email notification to background task
    background_tasks.add_task(
        send_talent_application_notification,
        name=request.name,
        email=request.email,
        role=request.role,
        experience=request.experience,
        portfolio_url=request.portfolio_url,
        linkedin_url=request.linkedin_url,
        github_url=request.github_url,
        introduction=request.introduction,
        request_id=rid,
    )
    
    return {
        "success": True,
        "message": "Thank you for joining the A&W Talent Network! Our engineering leadership will review your profile and reach out when suitable opportunities arise."
    }

@router.post("/feedback")
def submit_feedback(request: FeedbackRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    rid = str(uuid.uuid4())[:8]
    user_name = (request.user_name or request.name or "Anonymous User").strip()
    raw_email = (request.user_email or request.email or "").strip()
    user_email = raw_email.lower() if raw_email else "anonymous@aveniq.internal"
    feedback_text = (request.feedback_text or request.message or "").strip()

    if not feedback_text:
        raise HTTPException(status_code=422, detail="Feedback comments cannot be empty.")

    logger.info("[%s] User feedback submission rating=%d category=%s email=%s", rid, request.rating, request.category, user_email)
    
    # Save to database for Admin Dashboard visibility
    fb_entry = FeedbackSubmission(
        id=str(uuid.uuid4()),
        user_id=None,
        user_name=user_name,
        user_email=user_email,
        rating=request.rating,
        category=request.category.strip(),
        feedback_text=feedback_text,
    )
    db.add(fb_entry)
    db.commit()

    background_tasks.add_task(
        send_feedback_notification,
        user_name=user_name,
        user_email=user_email,
        rating=request.rating,
        category=request.category,
        feedback_text=feedback_text,
        request_id=rid,
    )

    return {
        "success": True,
        "message": "Thank you for your valuable feedback! It has been submitted directly to the engineering team."
    }

@router.post("/support")
def submit_support_ticket(request: SupportTicketRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    rid = str(uuid.uuid4())[:8]
    priority = (request.priority or "medium").strip().lower() or "medium"
    logger.info("[%s] Support ticket submission subject=%s priority=%s email=%s", rid, request.subject, priority, request.user_email)
    
    ticket = ContactSubmission(
        id=str(uuid.uuid4()),
        name=request.user_name.strip(),
        email=request.user_email.lower().strip(),
        subject=request.subject.strip(),
        message=request.message.strip(),
        category="support",
        metadata_json={
            "priority": priority,
            "status": "open",
        }
    )
    db.add(ticket)
    db.commit()

    background_tasks.add_task(
        send_contact_form_notification,
        name=request.user_name.strip(),
        email=request.user_email.lower().strip(),
        subject=f"[Support Ticket - {priority.upper()}] {request.subject.strip()}",
        message=request.message.strip(),
        request_id=rid,
    )

    return {
        "success": True,
        "message": "Support ticket created successfully. Our team will follow up within 24 hours.",
        "ticket_id": ticket.id,
    }

@router.post("/privacy")
def submit_privacy_request(request: PrivacyRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    rid = str(uuid.uuid4())[:8]
    logger.info("[%s] Privacy request submission type=%s email=%s", rid, request.request_type, request.email)
    
    background_tasks.add_task(
        send_privacy_request_notification,
        name=request.name,
        email=request.email,
        request_type=request.request_type,
        details=request.details,
        request_id=rid,
    )

    return {
        "success": True,
        "message": "Your privacy request has been logged and dispatched to datavizstudioai@gmail.com. We will respond within 48 hours."
    }

@router.post("/security")
def submit_security_disclosure(request: SecurityDisclosureRequest, background_tasks: BackgroundTasks, db: Session = Depends(get_db)):
    rid = str(uuid.uuid4())[:8]
    logger.info("[%s] Security disclosure submission severity=%s component=%s reporter=%s", rid, request.severity, request.target_component, request.reporter_name)
    
    background_tasks.add_task(
        send_security_disclosure_notification,
        reporter_name=request.reporter_name,
        email=request.email,
        severity=request.severity,
        target_component=request.target_component,
        description=request.description,
        request_id=rid,
    )

    return {
        "success": True,
        "message": "Thank you for your responsible disclosure! Our Information Security Team has received the report and will validate the findings."
    }
