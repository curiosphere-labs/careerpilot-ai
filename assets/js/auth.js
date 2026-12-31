
import { supabase } from './supabase.js';

const form = document.getElementById('authForm');
const loginTab = document.getElementById('loginTab');
const signupTab = document.getElementById('signupTab');
const nameField = document.getElementById('nameField');
const fullName = document.getElementById('fullName');
const email = document.getElementById('email');
const password = document.getElementById('password');
const heading = document.getElementById('heading');
const subtitle = document.getElementById('subtitle');
const submitBtn = document.getElementById('submitBtn');
const forgotBtn = document.getElementById('forgotBtn');
const togglePassword = document.getElementById('togglePassword');
const message = document.getElementById('message');

const jobTitle = document.getElementById('jobTitle');
const jobCompany = document.getElementById('jobCompany');
const offerTitle = document.getElementById('offerTitle');
const offerSubtitle = document.getElementById('offerSubtitle');
const matchBadge = document.getElementById('matchBadge');
const visual = document.getElementById('visual');

let mode = 'login';
let busy = false;

function showMessage(text, type = 'success') {
  message.textContent = text;
  message.className = `message show ${type}`;
}

function clearMessage() {
  message.textContent = '';
  message.className = 'message';
}

function setBusy(value) {
  busy = value;
  submitBtn.disabled = value;
  submitBtn.textContent = value
    ? 'Please wait...'
    : mode === 'signup'
      ? 'Create account →'
      : mode === 'recovery'
        ? 'Update password →'
        : 'Sign in →';
}

function setMode(nextMode) {
  mode = nextMode;
  clearMessage();

  const signup = mode === 'signup';
  const recovery = mode === 'recovery';

  loginTab.classList.toggle('active', !signup && !recovery);
  signupTab.classList.toggle('active', signup);

  nameField.hidden = !signup;
  fullName.required = signup;

  email.closest('.field').hidden = recovery;
  password.closest('.field').querySelector('label').textContent =
    recovery ? 'New password' : 'Password';

  password.value = '';
  password.autocomplete = recovery ? 'new-password' :
    signup ? 'new-password' : 'current-password';

  forgotBtn.hidden = signup || recovery;

  heading.textContent = recovery
    ? 'Create a new password.'
    : signup
      ? 'Create your account.'
      : 'Welcome back.';

  subtitle.textContent = recovery
    ? 'Choose a strong password to secure your CareerPilot account.'
    : signup
      ? 'Build your professional identity and discover better opportunities.'
      : 'Your next career opportunity starts here.';

  setBusy(false);

  jobTitle.textContent = recovery
    ? 'New beginning'
    : signup
      ? 'Your next opportunity'
      : 'Senior Manager';

  jobCompany.textContent = recovery
    ? 'Secure your account'
    : signup
      ? 'Build your professional identity'
      : 'Your next career opportunity';

  offerTitle.textContent = recovery
    ? 'Account security'
    : signup
      ? 'Your journey begins'
      : 'Opportunity discovered';

  offerSubtitle.textContent = recovery
    ? 'Your account, protected'
    : signup
      ? 'Create your professional profile'
      : 'Your next move starts here';
}

loginTab.addEventListener('click', () => {
  if (!busy) setMode('login');
});

signupTab.addEventListener('click', () => {
  if (!busy) setMode('signup');
});

// Password visibility
togglePassword.addEventListener('click', () => {
  const visible = password.type === 'password';
  password.type = visible ? 'text' : 'password';
  togglePassword.textContent = visible ? 'HIDE' : 'SHOW';
  togglePassword.setAttribute(
    'aria-label',
    visible ? 'Hide password' : 'Show password'
  );
});

// Interactive visual reactions
email.addEventListener('input', () => {
  if (email.value.trim()) {
    offerTitle.textContent = 'Professional identity detected';
    offerSubtitle.textContent = 'Preparing your career journey';
    matchBadge.textContent = 'PROFILE READY';
  } else {
    matchBadge.textContent = '92% MATCH';
    offerTitle.textContent = 'Opportunity discovered';
    offerSubtitle.textContent = 'Your next move starts here';
  }
});

password.addEventListener('focus', () => {
  jobTitle.textContent = 'AI Intelligence';
  jobCompany.textContent = 'Preparing your next career move';
  offerTitle.textContent = 'Intelligence activated';
  offerSubtitle.textContent = 'Your journey is taking shape';
  visual.style.filter = 'brightness(1.12)';
});

password.addEventListener('blur', () => {
  visual.style.filter = '';
  jobTitle.textContent = mode === 'signup'
    ? 'Your next opportunity'
    : 'Senior Manager';
  jobCompany.textContent = mode === 'signup'
    ? 'Build your professional identity'
    : 'Your next career opportunity';
});

// Registration and login
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (busy) return;

  clearMessage();

  const userEmail = email.value.trim();
  const userPassword = password.value;

  if (userPassword.length < 8) {
    showMessage('Password must contain at least 8 characters.', 'error');
    return;
  }

  setBusy(true);

  try {
    if (mode === 'recovery') {
      const { error } = await supabase.auth.updateUser({
        password: userPassword
      });

      if (error) throw error;

      showMessage(
        'Your password has been updated successfully. You can now sign in.'
      );

      await supabase.auth.signOut();
      setMode('login');
      return;
    }

    if (mode === 'signup') {
      if (!fullName.value.trim()) {
        throw new Error('Please enter your full name.');
      }

      const { error } = await supabase.auth.signUp({
        email: userEmail,
        password: userPassword,
        options: {
          data: {
            full_name: fullName.value.trim()
          },
          emailRedirectTo: window.location.origin +
            window.location.pathname
        }
      });

      if (error) throw error;

      form.reset();
      showMessage(
        'Registration submitted! Please check your inbox and verify your email before signing in.'
      );

    } else {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email: userEmail,
          password: userPassword
        });

      if (error) throw error;

      if (!data.session) {
        throw new Error('Login session could not be established.');
      }

      showMessage(
        'Welcome back! Your CareerPilot account is authenticated successfully.'
      );

      offerTitle.textContent = 'Welcome aboard!';
      offerSubtitle.textContent = 'Your career journey continues';
      matchBadge.textContent = 'CONNECTED';

      // Redirect authenticated user to CareerPilot dashboard
window.location.href = 'dashboard.html';
    }

  } catch (error) {
    showMessage(
      error.message || 'Something went wrong. Please try again.',
      'error'
    );
  } finally {
    setBusy(false);
  }
});

// Password recovery email
forgotBtn.addEventListener('click', async () => {
  clearMessage();

  const userEmail = email.value.trim();

  if (!userEmail) {
    showMessage('Enter your email address first.', 'error');
    email.focus();
    return;
  }

  forgotBtn.disabled = true;

  try {
    const { error } =
      await supabase.auth.resetPasswordForEmail(userEmail, {
        redirectTo: window.location.origin +
          window.location.pathname + '?mode=recovery'
      });

    if (error) throw error;

    showMessage(
      'If an account exists for this email, a password recovery link has been sent.'
    );

  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    forgotBtn.disabled = false;
  }
});

// Supabase authentication events
supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') {
    setMode('recovery');
    showMessage('Enter your new password below.');
  }
});

// Check for an existing recovery session after page initialization.
if (new URLSearchParams(window.location.search).get('mode') === 'recovery') {
  // Supabase will deliver PASSWORD_RECOVERY after processing the link.
  setMode('recovery');
} else {
  setMode('login');
}
