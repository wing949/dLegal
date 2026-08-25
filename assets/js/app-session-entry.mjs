import './auth-client.mjs?v=20260729-02';
import './profile-avatar.mjs?v=20260718-01';
import './storage-client.mjs?v=20260825-01';
import './session-security.js?v=20260723-03';

window.dispatchEvent(new CustomEvent('dlegal:auth-client-ready'));
