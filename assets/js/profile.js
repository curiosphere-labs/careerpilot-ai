
import { supabase } from './supabase.js';

const form = document.getElementById('profileForm');
const saveBtn = document.getElementById('saveProfileBtn');
const statusMessage = document.getElementById('statusMessage');

let currentUser = null;
let loading = false;

const getValue = id =>
  document.getElementById(id)?.value?.trim() || '';

const setValue = (id, value) => {
  const element = document.getElementById(id);
  if (element && value !== null && value !== undefined) {
    element.value = value;
  }
};

const splitList = value =>
  value.split(',').map(item => item.trim()).filter(Boolean);

const joinList = value =>
  Array.isArray(value) ? value.join(', ') : '';

function showStatus(message, type = 'success') {
  statusMessage.textContent = message;
  statusMessage.className = `status show ${type}`;
  statusMessage.scrollIntoView({
    behavior: 'smooth',
    block: 'nearest'
  });
}

function calculateCompletion() {
  const fields = [
    'fullName',
    'phone',
    'city',
    'state',
    'summary',
    'qualification',
    'institution',
    'company',
    'designation',
    'totalExperience',
    'skillsInput',
    'targetRoles',
    'preferredLocations',
    'workMode'
  ];

  const completed = fields.filter(id => getValue(id)).length;
  return Math.round((completed / fields.length) * 100);
}

function updateProgress() {
  const percent = calculateCompletion();

  document.getElementById('progressFill').style.width =
    `${percent}%`;

  document.getElementById('progressText').textContent =
    `${percent}%`;

  return percent;
}

function populateProfile(profile) {
  setValue('fullName', profile.full_name);
  setValue('profileEmail', profile.email);
  setValue('phone', profile.phone);
  setValue('dob', profile.date_of_birth);
  setValue('city', profile.city);
  setValue('state', profile.state);
  setValue('country', profile.country || 'India');
  setValue('linkedin', profile.linkedin_url);
  setValue('portfolio', profile.portfolio_url);
  setValue('summary', profile.professional_summary);
  setValue('designation', profile.current_designation);
  setValue('company', profile.current_company);
  setValue('totalExperience', profile.total_experience_months);
}

function populatePreferences(preferences) {
  if (!preferences) return;

  setValue(
    'targetRoles',
    joinList(preferences.preferred_designations)
  );

  setValue(
    'preferredIndustries',
    joinList(preferences.preferred_industries)
  );

  setValue(
    'preferredLocations',
    joinList(preferences.preferred_locations)
  );

  setValue(
    'workMode',
    joinList(preferences.work_modes) || ''
  );

  setValue(
    'preferredEmployment',
    joinList(preferences.employment_types) || ''
  );

  setValue('minSalary', preferences.minimum_salary);
  setValue('maxSalary', preferences.maximum_salary);
  setValue('noticePeriod', preferences.notice_period);
  setValue('experienceLevel', preferences.experience_level);
  setValue('jobAge', preferences.maximum_job_age_days ?? 30);
  setValue('matchScore', preferences.minimum_match_score ?? 60);
}

function populateAdditionalDetails(data) {
  if (!data) return;

  const education = data.education || {};
  const employment = data.employment || {};
  const skills = data.skills || {};
  const certification = data.certification || {};

  setValue('qualification', education.qualification);
  setValue('educationLevel', education.education_level);
  setValue('institution', education.institution);
  setValue('specialization', education.specialization);
  setValue('educationStart', education.start_year);
  setValue('educationEnd', education.completion_year);
  setValue('grade', education.grade_or_score);

  setValue('industry', employment.industry);
  setValue('employmentType', employment.employment_type);
  setValue('workLocation', employment.location);
  setValue('workStart', employment.start_date);
  setValue('workEnd', employment.end_date);
  setValue('responsibilities', employment.responsibilities);

  setValue('skillsInput', skills.names);
  setValue('skillCategory', skills.category);
  setValue('proficiency', skills.proficiency);

  setValue('certName', certification.name);
  setValue('certIssuer', certification.issuer);
  setValue('certIssueDate', certification.issue_date);
  setValue('certExpiryDate', certification.expiry_date);
  setValue('certUrl', certification.url);
}

async function loadProfile() {
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (profileError) throw profileError;

  if (profile) populateProfile(profile);

  const { data: preferences, error: preferencesError } =
    await supabase
      .from('career_preferences')
      .select('*')
      .eq('user_id', currentUser.id)
      .maybeSingle();

  if (preferencesError) throw preferencesError;

  populatePreferences(preferences);

  const { data: sections, error: sectionsError } =
    await supabase
      .from('profile_sections')
      .select('id, section_data')
      .eq('user_id', currentUser.id)
      .eq('section_key', 'careerpilot_profile_v1')
      .limit(1);

  if (sectionsError) throw sectionsError;

  if (sections?.length) {
    populateAdditionalDetails(sections[0].section_data);
  }

  updateProgress();
}

function collectAdditionalDetails() {
  return {
    education: {
      qualification: getValue('qualification'),
      education_level: getValue('educationLevel'),
      institution: getValue('institution'),
      specialization: getValue('specialization'),
      start_year: getValue('educationStart'),
      completion_year: getValue('educationEnd'),
      grade_or_score: getValue('grade')
    },

    employment: {
      industry: getValue('industry'),
      employment_type: getValue('employmentType'),
      location: getValue('workLocation'),
      start_date: getValue('workStart'),
      end_date: getValue('workEnd'),
      responsibilities: getValue('responsibilities')
    },

    skills: {
      names: getValue('skillsInput'),
      category: getValue('skillCategory'),
      proficiency: getValue('proficiency')
    },

    certification: {
      name: getValue('certName'),
      issuer: getValue('certIssuer'),
      issue_date: getValue('certIssueDate'),
      expiry_date: getValue('certExpiryDate'),
      url: getValue('certUrl')
    }
  };
}

async function saveProfile(event) {
  event.preventDefault();

  if (loading) return;

  const minimumSalary = getValue('minSalary');
  const maximumSalary = getValue('maxSalary');

  if (
    minimumSalary &&
    maximumSalary &&
    Number(minimumSalary) > Number(maximumSalary)
  ) {
    showStatus(
      'Minimum salary cannot be greater than maximum salary.',
      'error'
    );
    return;
  }

  loading = true;
  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving profile...';

  try {
    const completion = updateProgress();

    // 1. Save personal and professional information.
    const profileData = {
      id: currentUser.id,
      full_name: getValue('fullName'),
      email: currentUser.email,
      phone: getValue('phone') || null,
      date_of_birth: getValue('dob') || null,
      city: getValue('city') || null,
      state: getValue('state') || null,
      country: getValue('country') || 'India',
      linkedin_url: getValue('linkedin') || null,
      portfolio_url: getValue('portfolio') || null,
      professional_summary: getValue('summary') || null,
      current_designation: getValue('designation') || null,
      current_company: getValue('company') || null,
      total_experience_months:
        Number(getValue('totalExperience')) || 0,
      profile_completion: completion,
      updated_at: new Date().toISOString()
    };

    const { error: profileError } = await supabase
      .from('profiles')
      .upsert(profileData, { onConflict: 'id' });

    if (profileError) throw profileError;

    // 2. Save career preferences.
    const preferencesData = {
      user_id: currentUser.id,
      preferred_designations: splitList(getValue('targetRoles')),
      preferred_industries: splitList(
        getValue('preferredIndustries')
      ),
      preferred_locations: splitList(
        getValue('preferredLocations')
      ),
      work_modes: getValue('workMode')
        ? [getValue('workMode').toLowerCase()]
        : [],
      employment_types: getValue('preferredEmployment')
        ? [getValue('preferredEmployment').toLowerCase()]
        : [],
      minimum_salary: minimumSalary
        ? Number(minimumSalary)
        : null,
      maximum_salary: maximumSalary
        ? Number(maximumSalary)
        : null,
      salary_currency: 'INR',
      experience_level: getValue('experienceLevel') || null,
      notice_period: getValue('noticePeriod') || null,
      maximum_job_age_days: Number(getValue('jobAge')) || 30,
      minimum_match_score: Number(getValue('matchScore')) || 60,
      updated_at: new Date().toISOString()
    };

    const { error: preferencesError } = await supabase
      .from('career_preferences')
      .upsert(preferencesData, { onConflict: 'user_id' });

    if (preferencesError) throw preferencesError;

    // 3. Save education, employment, skills and certification
    // as one profile data snapshot.
    const additionalDetails = collectAdditionalDetails();

    const { data: existingSections, error: sectionReadError } =
      await supabase
        .from('profile_sections')
        .select('id')
        .eq('user_id', currentUser.id)
        .eq('section_key', 'careerpilot_profile_v1')
        .limit(1);

    if (sectionReadError) throw sectionReadError;

    const sectionData = {
      user_id: currentUser.id,
      section_key: 'careerpilot_profile_v1',
      section_data: additionalDetails,
      updated_at: new Date().toISOString()
    };

    if (existingSections?.length) {
      const { error: sectionUpdateError } = await supabase
        .from('profile_sections')
        .update(sectionData)
        .eq('id', existingSections[0].id)
        .eq('user_id', currentUser.id);

      if (sectionUpdateError) throw sectionUpdateError;

    } else {
      const { error: sectionInsertError } = await supabase
        .from('profile_sections')
        .insert(sectionData);

      if (sectionInsertError) throw sectionInsertError;
    }

    showStatus(
      `Your profile has been saved successfully! Completion: ${completion}%.`,
      'success'
    );

  } catch (error) {
    console.error('CareerPilot profile save error:', error);

    showStatus(
      error.message || 'Unable to save your profile. Please try again.',
      'error'
    );

  } finally {
    loading = false;
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save my profile →';
  }
}

async function initialiseProfile() {
  try {
    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    if (!data.user) {
      window.location.href = 'auth.html';
      return;
    }

    currentUser = data.user;

    setValue('profileEmail', currentUser.email);

    await loadProfile();

  } catch (error) {
    console.error('CareerPilot profile loading error:', error);

    showStatus(
      error.message || 'Unable to load your profile.',
      'error'
    );
  }
}

form.addEventListener('submit', saveProfile);

form.addEventListener('input', updateProgress);
form.addEventListener('change', updateProgress);

initialiseProfile();
