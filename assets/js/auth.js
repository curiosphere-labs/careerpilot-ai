
import { supabase } from './supabase.js';

const form = document.getElementById('authForm');
const loginTab = document.getElementById('loginTab');
const signupTab = document.getElementById('signupTab');
const nameField = document.getElementById('nameField');
const heading = document.getElementById('heading');
const subtitle = document.getElementById('subtitle');
const submitBtn = document.getElementById('submitBtn');
const forgotBtn = document.getElementById('forgotBtn');
const message = document.getElementById('message');

let mode = 'login';

function showMessage(text, type = 'success') {
  message.textContent = text;
  message.className = `message show ${type}`;
}

function clearMessage() {
  message.textContent = '';
  message.className = 'message';
}

function setMode(nextMode) {
  mode = nextMode;
  clearMessage();

  const signup = mode === 'signup';

  loginTab.classList.toggle('active', !signup);
  signupTab.classList.toggle('active', signup);
  nameField.hidden = !signup;

  document.getElementById('fullName').required = signup;
  document.getElementById('password').autocomplete =
    signup ? 'new-password' : 'current-password';

  heading.textContent = signup
    ? 'Create your account.'
    : 'Welcome back.';

  subtitle.textContent = signup
    ? 'Build your professional identity and discover better opportunities.'
    : 'Your next career opportunity starts here.';

  submitBtn.textContent = signup ? 'Create account' : 'Sign in';
  forgotBtn.hidden = signup;
}

loginTab.addEventListener('click', () => setMode('login'));
signupTab.addEventListener('click', () => setMode('signup'));

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearMessage();

  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const fullName = document.getElementById('fullName').value.trim();

  submitBtn.disabled = true;
  submitBtn.textContent = 'Please wait...';

  try {
    if (mode === 'signup') {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: { full_name: fullName },
          emailRedirectTo: window.location.href.split('?')[0]
        }
      });

      if (error) throw error;

      showMessage(
        'Account request received. Please check your email for the verification link.'
      );
      form.reset();

    } else {
      const { data, error } =
        await supabase.auth.signInWithPassword({
          email,
          password
        });

      if (error) throw error;

      showMessage(
        'Login successful! Your CareerPilot account is authenticated.'
      );

      // Dashboard navigation will be connected
      // when the dashboard module is ready.
    }

  } catch (error) {
    showMessage(error.message || 'Something went wrong.', 'error');
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent =
      mode === 'signup' ? 'Create account' : 'Sign in';
  }
});

forgotBtn.addEventListener('click', async () => {
  clearMessage();

  const email = document.getElementById('email').value.trim();

  if (!email) {
    showMessage('Please enter your email address first.', 'error');
    return;
  }

  forgotBtn.disabled = true;

  try {
    const { error } = await supabase.auth.resetPasswordForEmail(
      email,
      {
        redirectTo: window.location.href.split('?')[0] +
          '?mode=recovery'
      }
    );

    if (error) throw error;

    showMessage(
      'If an account exists for this address, a password recovery email has been requested.'
    );

  } catch (error) {
    showMessage(error.message, 'error');
  } finally {
    forgotBtn.disabled = false;
  }
});

// Detect password recovery and authenticated sessions.
supabase.auth.onAuthStateChange((event) => {
  if (event === 'PASSWORD_RECOVERY') {
    showMessage(
      'Password recovery session detected. Password reset interface will be connected next.'
    );
  }
});

setMode('login');
