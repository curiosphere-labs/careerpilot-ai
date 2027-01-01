
import { supabase } from './supabase.js';

// ==================================================
// ELEMENTS AND STATE
// ==================================================

const welcomeName = document.getElementById('welcomeName');
const userAvatar = document.getElementById('userAvatar');

const totalJobsElement = document.getElementById('totalJobs');
const strongMatchesElement = document.getElementById('strongMatches');
const appliedJobsElement = document.getElementById('appliedJobs');
const savedJobsElement = document.getElementById('savedJobs');

const profileScore = document.getElementById('profileScore');
const profileProgress = document.getElementById('profileProgress');
const profileMessage = document.getElementById('profileMessage');

const jobList = document.getElementById('jobList');
const searchForm = document.getElementById('jobSearchForm');

const searchKeyword = document.getElementById('jobSearchKeyword');
const searchLocation = document.getElementById('jobSearchLocation');
const searchType = document.getElementById('jobSearchType');

const dateFilter = document.getElementById('dateFilter');
const workModeFilter = document.getElementById('workModeFilter');
const matchFilter = document.getElementById('matchFilter');

const logoutButton = document.getElementById('logoutButton');
const logoutScreen = document.getElementById('logoutScreen');

let currentUser = null;
let allJobs = [];
let matchScores = new Map();
let applicationRecords = [];

// ==================================================
// COMMON HELPERS
// ==================================================

function escapeHTML(value) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  })[character]);
}
function cleanJobDescription(value) {
  if (!value) return '';

  let cleaned = String(value);

  // Decode HTML entities and remove HTML markup safely.
  for (let i = 0; i < 2; i++) {
    const parsed = new DOMParser().parseFromString(
      cleaned,
      'text/html'
    );

    cleaned = parsed.body.textContent || '';
  }

  return cleaned
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+/g, ' ')
    .replace(/\n\s*\n\s*\n/g, '\n\n')
    .trim();
}
function formatDate(value) {
  if (!value) return 'Date not available';

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return 'Date not available';
  }

  return date.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

function getDaysAgo(value) {
  if (!value) return null;

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return null;

  return Math.max(
    0,
    Math.floor((Date.now() - date.getTime()) / 86400000)
  );
}

function formatSalary(job) {
  if (!job.salary_min && !job.salary_max) {
    return 'Salary not disclosed';
  }

  const formatAmount = amount =>
    Number(amount).toLocaleString('en-IN');

  if (job.salary_min && job.salary_max) {
    return `₹${formatAmount(job.salary_min)} – ₹${formatAmount(job.salary_max)}`;
  }

  if (job.salary_min) {
    return `From ₹${formatAmount(job.salary_min)}`;
  }

  return `Up to ₹${formatAmount(job.salary_max)}`;
}

function safeApplyLink(job) {
  if (job.apply_url) {
    try {
      const url = new URL(job.apply_url);

      if (url.protocol === 'https:' || url.protocol === 'http:') {
        return {
          url: url.href,
          label: 'Apply now'
        };
      }
    } catch {
      // Invalid URL: try the next available application method.
    }
  }

  if (job.application_email) {
    const email = String(job.application_email).trim();

    if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return {
        url: `mailto:${email}`,
        label: 'Email application'
      };
    }
  }

  return null;
}

// ==================================================
// PROFILE INFORMATION
// ==================================================

async function loadUserProfile() {
  const { data, error } = await supabase
    .from('profiles')
    .select('full_name, profile_completion')
    .eq('id', currentUser.id)
    .maybeSingle();

  if (error) throw error;

  const name = data?.full_name?.trim() || 'Professional';

  welcomeName.textContent = name.split(' ')[0];

  userAvatar.textContent = name
    .split(/\s+/)
    .slice(0, 2)
    .map(part => part[0])
    .join('')
    .toUpperCase();

  const completion = Math.min(
    100,
    Math.max(0, Number(data?.profile_completion || 0))
  );

  profileScore.textContent = `${completion}%`;
  profileProgress.style.width = `${completion}%`;
  profileProgress.setAttribute('aria-valuenow', String(completion));

  if (completion >= 80) {
    profileMessage.textContent =
      'Your professional profile is looking great.';
  } else if (completion >= 40) {
    profileMessage.textContent =
      'Add more details to improve your job matching.';
  } else {
    profileMessage.textContent =
      'Complete your profile to improve job matching.';
  }
}

// ==================================================
// LOAD JOB MATCH SCORES
// ==================================================

async function loadMatchScores() {
  const { data, error } = await supabase
    .from('job_matches')
    .select('job_id, match_score')
    .eq('user_id', currentUser.id);

  if (error) throw error;

  matchScores = new Map();

  (data || []).forEach(match => {
    const score = Number(match.match_score || 0);

    const existing = matchScores.get(match.job_id) || 0;

    if (score > existing) {
      matchScores.set(match.job_id, score);
    }
  });
}

// ==================================================
// LOAD JOBS
// ==================================================

async function loadJobs() {
  const { data, error } = await supabase
    .from('jobs')
    .select('*')
    .eq('listing_status', 'active')
    .order('posted_at', {
      ascending: false,
      nullsFirst: false
    })
    .limit(200);

  if (error) throw error;

  allJobs = data || [];

  totalJobsElement.textContent = allJobs.length;

  renderJobs();
}

// ==================================================
// LOAD APPLICATIONS
// ==================================================

async function loadApplications() {
  const { data, error } = await supabase
    .from('applications')
    .select('job_id, status, applied_at')
    .eq('user_id', currentUser.id);

  if (error) throw error;

  applicationRecords = data || [];

  const appliedStatuses = [
    'applied',
    'submitted',
    'shortlisted',
    'interview',
    'rejected',
    'selected',
    'offer_received'
  ];

  const applied = applicationRecords.filter(record =>
    appliedStatuses.includes(
      String(record.status || '').toLowerCase()
    )
  ).length;

  const shortlisted = applicationRecords.filter(record =>
    ['shortlisted', 'interview'].includes(
      String(record.status || '').toLowerCase()
    )
  ).length;

  const rejected = applicationRecords.filter(record =>
    String(record.status || '').toLowerCase() === 'rejected'
  ).length;

  appliedJobsElement.textContent = applied;

  document.getElementById('statusApplied').textContent = applied;

  document.getElementById('statusShortlisted').textContent =
    shortlisted;

  document.getElementById('statusRejected').textContent =
    rejected;

  // Saved jobs will be connected when that feature is implemented.
  savedJobsElement.textContent = '—';
  document.getElementById('statusSaved').textContent = '—';
}

// ==================================================
// CALCULATE MATCH STATISTICS
// ==================================================

function updateMatchStatistics() {
  const strongMatches = [...matchScores.values()]
    .filter(score => score >= 70).length;

  strongMatchesElement.textContent = strongMatches;
}

// ==================================================
// FILTER JOBS
// ==================================================

function getFilteredJobs() {
  const keyword = searchKeyword.value.trim().toLowerCase();
  const location = searchLocation.value.trim().toLowerCase();

  const category = searchType.value;
  const maximumAge = dateFilter.value;
  const workMode = workModeFilter.value.toLowerCase();

  const minimumMatch = Number(matchFilter.value || 0);

  return allJobs.filter(job => {
    const score = matchScores.get(job.id);

    const searchableText = [
      job.job_title,
      job.company_name,
      job.location,
      job.job_description,
      ...(Array.isArray(job.required_skills)
        ? job.required_skills
        : [])
    ].join(' ').toLowerCase();

    if (keyword && !searchableText.includes(keyword)) {
      return false;
    }

    if (
      location &&
      !String(job.location || '').toLowerCase().includes(location)
    ) {
      return false;
    }

    if (category === 'government' && !job.is_government_job) {
      return false;
    }

    if (category === 'private' && job.is_government_job) {
      return false;
    }

    if (maximumAge !== 'all') {
      const days = getDaysAgo(job.posted_at);

      if (days === null || days > Number(maximumAge)) {
        return false;
      }
    }

    if (workMode) {
      const jobMode = String(job.work_mode || '').toLowerCase();

      if (!jobMode.includes(workMode)) {
        return false;
      }
    }

    // Only apply match filtering when a real score exists.
    if (
      minimumMatch > 0 &&
      (score === undefined || score < minimumMatch)
    ) {
      return false;
    }

    return true;
  });
}

// ==================================================
// RENDER JOB CARDS
// ==================================================

function renderJobs() {
  const jobs = getFilteredJobs();

  if (!jobs.length) {
    jobList.innerHTML = `
      <div class="empty-state">
        <strong>No matching opportunities found.</strong>
        Try changing your search terms or filters.
        New opportunities will appear as jobs are added to CareerPilot.
      </div>
    `;

    return;
  }

  jobList.innerHTML = jobs.map(job => {
    const score = matchScores.get(job.id);

    const company = escapeHTML(job.company_name || 'Company');

    const title = escapeHTML(job.job_title || 'Job opportunity');

    const location = escapeHTML(
      job.location || 'Location not specified'
    );

    const workMode = escapeHTML(
      job.work_mode || 'Not specified'
    );

    const salary = escapeHTML(formatSalary(job));

    const postedDate = formatDate(job.posted_at);

    const daysAgo = getDaysAgo(job.posted_at);

    const postedText = daysAgo === null
      ? 'Posting date unavailable'
      : daysAgo === 0
        ? 'Posted today'
        : `Posted ${daysAgo} day(s) ago`;

    const governmentLabel = job.is_government_job
      ? '<span class="coming-tag">GOVERNMENT</span>'
      : '';

    const apply = safeApplyLink(job);

    const applicationButton = apply
      ? `<a class="apply-btn"
            href="${escapeHTML(apply.url)}"
            target="_blank"
            rel="noopener noreferrer">${escapeHTML(apply.label)}</a>`
      : '<span class="small-btn">Application link unavailable</span>';

    const sourceUrl = job.source_url
      ? (() => {
          try {
            const url = new URL(job.source_url);

            if (url.protocol === 'https:' || url.protocol === 'http:') {
              return `<a class="small-btn"
                        href="${escapeHTML(url.href)}"
                        target="_blank"
                        rel="noopener noreferrer">Job details</a>`;
            }
          } catch {
            return '';
          }

          return '';
        })()
      : '';

    const cleanedDescription = cleanJobDescription(
  job.job_description
);

const description = escapeHTML(
  cleanedDescription || 'Full job description is not available. Please visit the original listing.'
);

    const skills = Array.isArray(job.required_skills)
      ? job.required_skills
          .slice(0, 6)
          .map(skill => escapeHTML(
            typeof skill === 'string'
              ? skill
              : skill?.name || ''
          ))
          .filter(Boolean)
          .join(' · ')
      : '';

    const companyInitial = escapeHTML(
      company.charAt(0).toUpperCase()
    );

    return `
      <article class="job-card">

        <div class="job-top">

          <div class="job-identity">

            <div class="company-icon">
              ${companyInitial}
            </div>

            <div>
              <h3>${title}</h3>
              <div class="company-name">${company}</div>
            </div>

          </div>

          <div class="match">
            ${score === undefined ? '—' : `${Math.round(score)}%`}
            <small>${score === undefined ? 'NOT SCORED' : 'AI MATCH'}</small>
          </div>

        </div>

        <div class="job-meta">
          <span>⌖ ${location}</span>
          <span>◷ ${workMode}</span>
          <span>${salary}</span>
          ${governmentLabel}
        </div>

        <div class="job-posted">
          ${escapeHTML(postedText)} · ${escapeHTML(postedDate)}
        </div>

        ${skills ? `
          <div class="job-posted" style="margin-top:10px;">
            Skills: ${skills}
          </div>
        ` : ''}

        <details style="margin-top:12px;">
          <summary style="color:var(--cyan);font-size:11px;cursor:pointer;">
            View job description
          </summary>

          <p style="color:var(--muted);font-size:11px;line-height:1.7;">
            ${description}
          </p>
        </details>

        <div class="job-footer">

          <span class="job-posted">
            ${escapeHTML(job.employment_type || 'Employment type not specified')}
          </span>

          <div class="job-actions">
            ${sourceUrl}
            ${applicationButton}
          </div>

        </div>

      </article>
    `;
  }).join('');
}

// ==================================================
// SEARCH AND FILTER EVENTS
// ==================================================

searchForm.addEventListener('submit', event => {
  event.preventDefault();
  renderJobs();
});

[
  searchKeyword,
  searchLocation,
  searchType,
  dateFilter,
  workModeFilter,
  matchFilter
].forEach(element => {
  element.addEventListener('change', renderJobs);
});

searchKeyword.addEventListener('input', renderJobs);

// ==================================================
// SIGN OUT EXPERIENCE
// ==================================================

async function handleLogout() {
  if (!logoutButton) return;

  logoutButton.disabled = true;
  logoutButton.textContent = 'Signing out…';

  try {
    const { error } = await supabase.auth.signOut();

    if (error) throw error;

    // Session is cleared. Show the journey experience.
    document.body.style.overflow = 'hidden';

    if (logoutScreen) {
      logoutScreen.classList.add('show');
      logoutScreen.setAttribute('aria-hidden', 'false');

      const firstLink = logoutScreen.querySelector('a');

      if (firstLink) {
        firstLink.focus();
      }
    } else {
      window.location.href = 'index.html';
    }

  } catch (error) {
    console.error('CareerPilot sign-out error:', error);

    logoutButton.disabled = false;
    logoutButton.textContent = 'Log out ↗';

    alert('We could not complete sign out. Please try again.');
  }
}

if (logoutButton) {
  logoutButton.addEventListener('click', handleLogout);
}

// ==================================================
// INITIALISE DASHBOARD
// ==================================================

async function initialiseDashboard() {
  try {
    const { data, error } = await supabase.auth.getUser();

    if (error) throw error;

    if (!data.user) {
      window.location.replace('auth.html');
      return;
    }

    currentUser = data.user;

    await loadUserProfile();
    await loadMatchScores();
    await loadJobs();
    await loadApplications();

    updateMatchStatistics();

  } catch (error) {
    console.error('CareerPilot dashboard error:', error);

    if (error?.status === 401 || error?.status === 403) {
      window.location.replace('auth.html');
      return;
    }

    if (jobList) {
      jobList.innerHTML = `
        <div class="empty-state">
          <strong>Unable to load dashboard information.</strong>
          ${escapeHTML(error.message || 'Please refresh and try again.')}
        </div>
      `;
    }
  }
}

initialiseDashboard();
