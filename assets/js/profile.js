
import { supabase } from './supabase.js';

const form = document.getElementById('profileForm');
const saveBtn = document.getElementById('saveProfileBtn');
const statusMessage = document.getElementById('statusMessage');

const certificationList = document.getElementById('certificationList');
const certificationTemplate = document.getElementById('certificationTemplate');
const addCertificationBtn = document.getElementById('addCertificationBtn');

let currentUser = null;
let loading = false;
let originalCertificationIds = [];

// --------------------------------------------------
// COMMON HELPERS
// --------------------------------------------------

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

// --------------------------------------------------
// PROFILE COMPLETION
// --------------------------------------------------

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

// --------------------------------------------------
// LOAD PERSONAL PROFILE
// --------------------------------------------------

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

// --------------------------------------------------
// LOAD CAREER PREFERENCES
// --------------------------------------------------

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
    Array.isArray(preferences.work_modes)
      ? preferences.work_modes[0] || ''
      : ''
  );

  setValue(
    'preferredEmployment',
    Array.isArray(preferences.employment_types)
      ? preferences.employment_types[0] || ''
      : ''
  );

  setValue('minSalary', preferences.minimum_salary);
  setValue('maxSalary', preferences.maximum_salary);
  setValue('noticePeriod', preferences.notice_period);
  setValue('experienceLevel', preferences.experience_level);
  setValue('jobAge', preferences.maximum_job_age_days ?? 30);
  setValue('matchScore', preferences.minimum_match_score ?? 60);
}

// --------------------------------------------------
// LOAD ADDITIONAL PROFILE DETAILS
// --------------------------------------------------

function populateAdditionalDetails(data) {
  if (!data) return;

  const education = data.education || {};
  const employment = data.employment || {};
  const skills = data.skills || {};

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
}

// --------------------------------------------------
// MULTIPLE CERTIFICATIONS
// --------------------------------------------------

function updateCertificationNumbers() {
  certificationList
    .querySelectorAll('.certification-card')
    .forEach((card, index) => {
      card.querySelector('.certification-number').textContent =
        `Certification ${index + 1}`;
    });
}

function addCertificationCard(cert = {}) {
  const fragment = certificationTemplate.content.cloneNode(true);

  const card = fragment.querySelector('.certification-card');

  if (cert.id) {
    card.dataset.id = cert.id;
  }

  card.querySelector('.cert-name').value =
    cert.certification_name || '';

  card.querySelector('.cert-issuer').value =
    cert.issuing_organization || '';

  card.querySelector('.cert-issue-date').value =
    cert.issue_date || '';

  card.querySelector('.cert-expiry-date').value =
    cert.expiry_date || '';

  card.querySelector('.cert-url').value =
    cert.credential_url || '';

  card.querySelector('.remove-cert').addEventListener('click', () => {
    card.remove();
    updateCertificationNumbers();
  });

  certificationList.appendChild(card);

  updateCertificationNumbers();
}

async function loadCertifications() {
  const { data, error } = await supabase
    .from('certifications')
    .select('*')
    .eq('user_id', currentUser.id)
    .order('created_at', { ascending: true });

  if (error) throw error;

  originalCertificationIds = (data || []).map(cert => cert.id);

  certificationList.innerHTML = '';

  if (data && data.length > 0) {
    data.forEach(cert => addCertificationCard(cert));
  } else {
    // Show one blank card for a new user.
    addCertificationCard();
  }
}

async function saveCertifications() {
  const cards = [
    ...certificationList.querySelectorAll('.certification-card')
  ];

  const records = cards.map(card => ({
    id: card.dataset.id || null,
    user_id: currentUser.id,
    certification_name:
      card.querySelector('.cert-name').value.trim(),
    issuing_organization:
      card.querySelector('.cert-issuer').value.trim() || null,
    issue_date:
      card.querySelector('.cert-issue-date').value || null,
    expiry_date:
      card.querySelector('.cert-expiry-date').value || null,
    credential_url:
      card.querySelector('.cert-url').value.trim() || null
  }));

  // Ignore completely empty cards, but reject partially filled cards
  // without a certification name.
  const incomplete = records.some(record => {
    const hasOtherDetails =
      record.issuing_organization ||
      record.issue_date ||
      record.expiry_date ||
      record.credential_url;

    return !record.certification_name && hasOtherDetails;
  });

  if (incomplete) {
    throw new Error(
      'Please enter the certification name for every filled certification card.'
    );
  }

  const validRecords = records.filter(
    record => record.certification_name
  );

  // Save new and existing certifications.
  for (const record of validRecords) {
    const { error } = await supabase
      .from('certifications')
      .upsert(record, { onConflict: 'id' });

    if (error) throw error;
  }

  // Identify certifications removed by the user.
  const retainedIds = validRecords
    .map(record => record.id)
    .filter(Boolean);

  const removedIds = originalCertificationIds.filter(
    id => !retainedIds.includes(id)
  );

  // Delete only this user's previously loaded removed records.
  if (removedIds.length > 0) {
    const { error } = await supabase
      .from('certifications')
      .delete()
      .eq('user_id', currentUser.id)
      .in('id', removedIds);

    if (error) throw error;
  }

  // Refresh the saved certification list and IDs.
  await loadCertifications();
}

// Add certification button.
addCertificationBtn.addEventListener('click', () => {
  addCertificationCard();

  certificationList.lastElementChild?.scrollIntoView({
    behavior: 'smooth',
    block: 'center'
  });
});

// --------------------------------------------------
// LOAD COMPLETE PROFILE
// --------------------------------------------------

async function loadProfile() {
  // Personal profile.
  const { data: profile, error: profileError } = await supabase
    .from('profiles')
    .select('*')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (profileError) throw profileError;

  if (profile) {
    populateProfile(profile);
  }

  // Career preferences.
  const { data: preferences, error: preferencesError } =
    await supabase
      .from('career_preferences')
      .select('*')
      .eq('user_id', currentUser.id)
      .maybeSingle();

  if (preferencesError) throw preferencesError;

  populatePreferences(preferences);

  // Education, employment and skills.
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

  // Load certifications from their dedicated database table.
  await loadCertifications();

  updateProgress();
}

// --------------------------------------------------
// COLLECT ADDITIONAL PROFILE DETAILS
// --------------------------------------------------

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
    }
  };
}

// --------------------------------------------------
// SAVE PROFILE
// --------------------------------------------------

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

      preferred_designations:
        splitList(getValue('targetRoles')),

      preferred_industries:
        splitList(getValue('preferredIndustries')),

      preferred_locations:
        splitList(getValue('preferredLocations')),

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

      maximum_job_age_days:
        Number(getValue('jobAge')) || 30,

      minimum_match_score:
        Number(getValue('matchScore')) || 60,

      updated_at: new Date().toISOString()
    };

    const { error: preferencesError } = await supabase
      .from('career_preferences')
      .upsert(preferencesData, { onConflict: 'user_id' });

    if (preferencesError) throw preferencesError;

    // 3. Save education, employment and skills.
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

    // 4. Save multiple certifications separately.
    await saveCertifications();

    showStatus(
      `Your profile and certifications have been saved successfully! Completion: ${completion}%.`,
      'success'
    );

  } catch (error) {
    console.error('CareerPilot profile save error:', error);

    showStatus(
      error.message ||
      'Unable to save your profile. Please try again.',
      'error'
    );

  } finally {
    loading = false;
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save my profile →';
  }
}

// --------------------------------------------------
// INITIALISE PROFILE
// --------------------------------------------------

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

// --------------------------------------------------
// EVENT LISTENERS
// --------------------------------------------------

form.addEventListener('submit', saveProfile);

form.addEventListener('input', updateProgress);
form.addEventListener('change', updateProgress);

initialiseProfile();
