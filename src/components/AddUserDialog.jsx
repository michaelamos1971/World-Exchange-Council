import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { validateNewUser } from '../lib/newUser.js';
import { createUser } from '../lib/data';
import './AddUserDialog.css';

export default function AddUserDialog({ live, users, onCreated, onClose }) {
  const dialog = useRef(null);
  const busy = useRef(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const previousFocus = document.activeElement;
    const modal = dialog.current;
    modal.showModal();
    modal.querySelector('[name="fullName"]').focus();
    return () => { modal.close(); previousFocus?.focus(); };
  }, []);

  const close = () => { if (!busy.current) onClose(); };
  const submit = async (event) => {
    event.preventDefault();
    if (busy.current) return;
    const form = event.currentTarget;
    setError('');
    let values;
    try {
      const fields = Object.fromEntries(new FormData(form));
      values = validateNewUser(fields);
      if (values.password !== fields.confirmPassword) throw new Error('The passwords do not match.');
      if (users.some((user) => user.email?.toLowerCase() === values.email)) {
        throw new Error('A user with this email already exists. Find them in User maintenance to edit their account.');
      }
    } catch (validationError) {
      setError(validationError.message);
      return;
    }
    busy.current = true;
    setSaving(true);
    try {
      const user = live ? await createUser(values) : {
        id: crypto.randomUUID(), email: values.email, fullName: values.fullName,
        mobilePhone: values.mobilePhone, role: values.role, isActive: true,
        addressLine1: '', addressLine2: '', city: '', state: '', postalCode: '',
        officePhone: '', website: '', duprRating: null,
      };
      form.reset();
      onCreated(user);
    } catch (createError) {
      setError(createError.message || 'Unable to create this user. Please try again.');
    } finally {
      busy.current = false;
      setSaving(false);
    }
  };

  return <dialog ref={dialog} className="modal add-user-dialog" aria-labelledby="add-user-title" aria-describedby="add-user-description" onCancel={(event) => { event.preventDefault(); close(); }}>
    <button className="modal-close" type="button" aria-label="Close add user" disabled={saving} onClick={close}><X /></button>
    <form className="user-form" onSubmit={submit} aria-busy={saving}>
      <p className="eyebrow">User maintenance</p>
      <h2 id="add-user-title">Add new user</h2>
      <p id="add-user-description">Create an account with a password. Share the login details directly with the new user; no email is sent.</p>
      {!live && <p className="add-user-demo">Demo mode: this adds a sample user for this preview only.</p>}
      <fieldset disabled={saving}>
        <div className="form-grid">
          <label className="full">Full name<input autoFocus name="fullName" required maxLength={200} autoComplete="off" /></label>
          <label className="full">Email<input name="email" type="email" required maxLength={254} autoComplete="off" /></label>
          <label>Role<select name="role" defaultValue="member"><option value="member">Member</option><option value="admin">Administrator</option></select></label>
          <label>Mobile phone (optional)<input name="mobilePhone" type="tel" maxLength={40} autoComplete="off" /></label>
          <label className="full">Password<input name="password" type="password" required minLength={12} maxLength={72} autoComplete="new-password" aria-describedby="new-user-password-help" /></label>
          <p id="new-user-password-help" className="field-note full">Use 12–72 characters. Accented characters and emoji can count as multiple bytes. The user can sign in with this password.</p>
          <label className="full">Confirm password<input name="confirmPassword" type="password" required minLength={12} maxLength={72} autoComplete="new-password" /></label>
        </div>
      </fieldset>
      {error && <div className="modal-global-error" role="alert">{error}</div>}
      <div className="modal-actions"><button type="button" className="button secondary" disabled={saving} onClick={close}>Cancel</button><button className="button primary" disabled={saving}>{saving ? 'Adding user…' : 'Add user'}</button></div>
    </form>
  </dialog>;
}
