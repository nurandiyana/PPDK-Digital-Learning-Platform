// "My profile" for teachers and admins: a pop-up box where the logged-in user changes their
// own name, avatar (a picture and a colour from the config) and password.
// Every rule is checked by the server (/api/profile); this file only shows the form.

// The one place that talks to the server (it adds the login token for us).
import { api } from '../services/apiClient.js';
// The shared helpers for building page elements safely (text only, never HTML).
import { el, label, showMessage, withFeedback, avatarElement } from './ui.js';

// Makes one group of round choices (pictures or colours) as radio buttons.
// name = the field name; options = [{ value, text, content, style }]; selected = the chosen value.
function choiceGroup(legend, name, options, selected) {
  // A fieldset groups the choices under one title, for screen readers too.
  return el('fieldset', { class: 'choices' },
    // The group's title, e.g. "Picture".
    el('legend', {}, legend),
    // One round choice per option.
    options.map((option) => el('label', { class: 'choice', title: option.text },
      // The real radio button (hidden from sight, but still used by keyboard and screen readers).
      el('input', { type: 'radio', name, value: option.value, checked: option.value === selected, 'aria-label': option.text }),
      // The round tile that is shown instead.
      el('span', { class: 'choice-tile', style: option.style, 'aria-hidden': 'true' }, option.content))));
}

// Opens the "My profile" box for the logged-in user.
// avatarSettings = the avatar pictures and colours from the config; onSaved(user) = called after
// the name or avatar is saved, so the page can update the top bar and greeting.
export function openProfile(user, avatarSettings, onSaved) {
  // The user's current avatar, or the default until they pick one.
  const current = user.avatar || avatarSettings.default;
  // The big avatar at the top, which changes as the user picks (a live preview).
  const preview = el('div', { class: 'profile-preview' }, avatarElement(user, avatarSettings, 'avatar-large'));
  // The name shown next to the preview.
  const heading = el('h2', { id: 'profile-title' }, user.name);

  // ----- Name and avatar form -----
  // The name box, with the same length limit the server uses.
  const nameInput = el('input', { name: 'name', value: user.name, required: true, maxlength: '100', autocomplete: 'name' });
  // The picture choices: the first letter of the name, or a picture from the config.
  const initial = (user.name || '?').trim().charAt(0).toUpperCase();
  const pictures = choiceGroup('Picture', 'icon', Object.entries(avatarSettings.icons).map(([value, picture]) => ({
    value,                                   // e.g. 'owl'
    text: value === 'letter' ? 'First letter of my name' : label(value), // e.g. 'Owl'
    content: picture || initial,             // the picture, or the letter
  })), current.icon);
  // The colour choices from the config.
  const colours = choiceGroup('Colour', 'colour', Object.entries(avatarSettings.colours).map(([value, colour]) => ({
    value,                                   // e.g. 'sky'
    text: label(value),                      // e.g. 'Sky'
    content: '',                             // just the colour
    style: `background: ${colour}`,          // the colour from the config
  })), current.colour);
  // Where "Profile saved." or an error appears.
  const profileMessage = el('p', { class: 'message' });
  // The form itself.
  const profileForm = el('form', { class: 'profile-section' },
    el('label', {}, 'Display name', nameInput),
    pictures,
    colours,
    el('div', { class: 'actions' }, el('button', { type: 'submit' }, 'Save profile'), profileMessage));

  // Reads what is chosen in the form right now.
  const chosen = () => {
    // The form's values.
    const data = new FormData(profileForm);
    // The name and the avatar choice.
    return { name: String(data.get('name') || ''), avatar: { icon: data.get('icon'), colour: data.get('colour') } };
  };
  // Shows the choice in the big preview as the user types or picks.
  const updatePreview = () => {
    // What is chosen now.
    const { name, avatar } = chosen();
    // Redraw the big avatar with it.
    preview.replaceChildren(avatarElement({ name: name || user.name, avatar }, avatarSettings, 'avatar-large'));
  };
  // Update the preview on every change.
  profileForm.addEventListener('input', updatePreview);
  // Saving the name and avatar.
  profileForm.addEventListener('submit', (event) => {
    // Do not reload the page.
    event.preventDefault();
    // Send the change and show the result.
    withFeedback(profileMessage, async () => {
      // The server checks the name and avatar and sends back the updated account.
      const saved = await api('PUT', '/profile', chosen());
      // Show the new name in the box's heading.
      heading.textContent = saved.name;
      // Remember the new details for the next time the box opens.
      Object.assign(user, saved);
      // Let the page update the top bar and greeting.
      onSaved(saved);
    }, 'Profile saved.');
  });

  // ----- Password form -----
  // Where "Password changed." or an error appears.
  const passwordMessage = el('p', { class: 'message' });
  // The three password boxes (the browser's password manager understands these autocomplete names).
  const passwordForm = el('form', { class: 'profile-section' },
    el('h3', {}, 'Change password'),
    el('div', { class: 'form-grid' },
      el('label', {}, 'Current password', el('input', { name: 'currentPassword', type: 'password', required: true, autocomplete: 'current-password' })),
      el('label', {}, 'New password', el('input', { name: 'newPassword', type: 'password', required: true, minlength: '8', autocomplete: 'new-password' })),
      el('label', {}, 'Type the new password again', el('input', { name: 'confirmPassword', type: 'password', required: true, autocomplete: 'new-password' }))),
    el('div', { class: 'actions' }, el('button', { type: 'submit' }, 'Change password'), passwordMessage));
  // Changing the password.
  passwordForm.addEventListener('submit', (event) => {
    // Do not reload the page.
    event.preventDefault();
    // The three passwords that were typed.
    const data = new FormData(passwordForm);
    // The two new ones must match, so a typing mistake does not lock the user out.
    if (data.get('newPassword') !== data.get('confirmPassword')) {
      // Say so and stop.
      showMessage(passwordMessage, 'The two new passwords are not the same.', 'error');
      return;
    }
    // Send the change and show the result.
    withFeedback(passwordMessage, async () => {
      // The server checks the current password and the new password's length.
      await api('PUT', '/profile/password', { currentPassword: data.get('currentPassword'), newPassword: data.get('newPassword') });
      // Clear the boxes, so the passwords do not stay on the screen.
      passwordForm.reset();
    }, 'Password changed. Use the new password next time you log in.');
  });

  // ----- The pop-up box -----
  // The box, with a Close button, the preview, and the two forms.
  const dialog = el('dialog', { class: 'profile-dialog', 'aria-labelledby': 'profile-title' },
    // The Close button in the corner.
    el('button', { type: 'button', class: 'close', 'aria-label': 'Close My profile', onclick: () => dialog.close() }, '×'),
    // The preview, the name and the account details.
    el('div', { class: 'profile-head' }, preview,
      el('div', {}, el('p', { class: 'eyebrow-dark' }, 'My profile'), heading, el('p', { class: 'hint' }, `@${user.username} · ${label(user.role)}`))),
    // The two forms.
    profileForm,
    passwordForm);
  // When the box closes (Close button or Escape), remove it from the page.
  dialog.addEventListener('close', () => dialog.remove());
  // Add it to the page and open it as a pop-up.
  document.body.append(dialog);
  dialog.showModal();
}
