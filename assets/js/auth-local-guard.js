(function guardDirectFilePreview() {
    'use strict';

    if (window.location.protocol !== 'file:') return;

    window.addEventListener('DOMContentLoaded', function showLocalFileWarning() {
        const warning = document.getElementById('localFileWarning');
        const submit = document.getElementById('loginSubmit');
        const forgotPassword = document.getElementById('forgotPasswordButton');

        if (warning) warning.hidden = false;
        if (submit) {
            submit.disabled = true;
            submit.setAttribute('aria-describedby', 'localFileWarning');
        }
        if (forgotPassword) forgotPassword.disabled = true;
    });
}());
