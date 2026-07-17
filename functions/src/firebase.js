"use strict";

const { initializeApp, getApps } = require("firebase-admin/app");
const { getAuth } = require("firebase-admin/auth");
const { getFirestore } = require("firebase-admin/firestore");

if (!getApps().length) initializeApp();

const auth = getAuth();
const db = getFirestore();

module.exports = { auth, db };
