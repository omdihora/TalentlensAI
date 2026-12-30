export interface UserProfile {
  job_title: string;
  department: string;
  phone: string;
  timezone: string;
  theme_preference: "light" | "dark" | "system";
  blind_review_default: boolean;
  email_notifications: boolean;
}

export interface User {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "recruiter" | "candidate";
  organization_id: string | null;
  organization_name: string;
  is_active: boolean;
  is_email_verified: boolean;
  auth_provider: string;
  mfa_enabled: boolean;
  created_at: string;
  profile?: UserProfile;
}

export interface ResumeItem {
  id: string;
  original_filename: string;
  file_size_bytes: number;
  page_count: number;
  current_version: number;
  processing_status: string;
  extraction_quality_score: number | null;
  used_ocr: boolean;
  processing_mode: string;
  error_message: string;
  is_duplicate: boolean;
  candidate_id: string | null;
  candidate_name: string;
  created_at: string;
}

export interface CandidateListItem {
  id: string;
  full_name: string;
  email: string;
  phone: string;
  location: string;
  total_experience_years: number;
  internship_experience_years: number;
  review_status: string;
  is_verified: boolean;
  skills: string[];
  top_education: string;
  resume_id: string | null;
  resume_filename: string;
  processing_status: string;
  extraction_quality: number | null;
  best_match: {
    id: string;
    job_id: string;
    job_title: string;
    overall_score: number | null;
    score_label: string;
  } | null;
  created_at: string;
}

export interface SkillWeight {
  name: string;
  weight: number;
}

export interface JobDescription {
  id: string;
  title: string;
  department: string;
  category: string;
  employment_type: string;
  location: string;
  work_mode: string;
  description: string;
  required_skills: SkillWeight[];
  preferred_skills: SkillWeight[];
  min_experience_years: number;
  responsibilities: string[];
  required_education: string[];
  required_certifications: string[];
  scoring_weights: Record<string, number>;
  application_deadline: string | null;
  status: string;
  is_template: boolean;
  current_version: number;
  applications_count: number;
  matches_count: number;
  avg_score: number | null;
  created_at: string;
  updated_at: string;
}

export interface MatchingBreakdownItem {
  category: string;
  raw_score: number | null;
  original_weight: number;
  normalized_weight: number;
  weighted_contribution: number;
  included: boolean;
}

export interface MatchingEvidenceItem {
  category: string;
  requirement: string;
  status: string;
  score_credit: number;
  evidence_text: string;
  page_number: number | null;
  similarity?: number | null;
}

export interface MatchingResultItem {
  id: string;
  job: string;
  job_title: string;
  job_version: number;
  candidate: string;
  candidate_name: string;
  candidate_email: string;
  candidate_status: string;
  candidate_experience: number;
  overall_score: number | null;
  score_label: string;
  requires_review: boolean;
  evidence_coverage: number;
  required_skill_score: number | null;
  preferred_skill_score: number | null;
  experience_score: number | null;
  project_responsibility_score: number | null;
  education_cert_score: number | null;
  matched_required_skills: { name: string; weight: number; evidence?: string; page_number?: number }[];
  missing_required_skills: { name: string; weight: number }[];
  matched_preferred_skills: { name: string; weight: number }[];
  missing_preferred_skills: { name: string; weight: number }[];
  related_skills_to_verify: { required: string; related_found: string }[];
  unverified_requirements: string[];
  explanation: { summary?: string; disclaimer?: string };
  ai_insights: {
    professional_summary?: string;
    documented_strengths?: string[];
    missing_competencies?: string[];
    clarification_needed?: string[];
    suggested_interview_questions?: string[];
    processing_mode?: string;
    disclaimer?: string;
  };
  processing_mode: string;
  engine_version: string;
  embedding_model_version: string;
  breakdowns: MatchingBreakdownItem[];
  evidence_items: MatchingEvidenceItem[];
}
