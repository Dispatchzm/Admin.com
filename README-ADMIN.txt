DISPATCH ADMIN PANEL - SEPARATE WEBSITE
=======================================

This is its own website, separate from the public Dispatch site. Upload it to
its OWN GitHub repository so it has its own address.

1. UPLOAD
   - GitHub > New repository (example name: dispatch-admin).
   - Unzip this file. Upload EVERYTHING inside, including the "images" folder.
   - Settings > Pages > Deploy from a branch > main > / (root) > Save.
   - Your admin address: https://YOUR-USERNAME.github.io/dispatch-admin/
     (Bookmark it. Do not link to it from the public site.)

2. FIREBASE (same project as the public site, already set up in firebase-config.js)
   - Authentication > Settings > Authorized domains: YOUR-USERNAME.github.io
     is already there from the public site, so nothing more is needed.
   - Firestore > Rules: delete everything and paste the rules below, Publish.

        rules_version = '2';
        service cloud.firestore {
          match /databases/{database}/documents {
            function signedIn() { return request.auth != null; }
            function isAdmin() { return signedIn() && exists(/databases/$(database)/documents/admins/$(request.auth.uid)); }
            match /admins/{uid} { allow read: if signedIn() && request.auth.uid == uid; allow write: if false; }
            match /users/{uid} { allow read, write: if signedIn() && request.auth.uid == uid; allow read: if isAdmin(); }
            match /loads/{id}   { allow read: if signedIn(); allow write: if isAdmin(); }
            match /trucks/{id}  { allow read: if signedIn(); allow write: if isAdmin(); }
            match /news/{id}    { allow read: if resource.data.status == 'Published' || isAdmin(); allow write: if isAdmin(); }
            match /revenue/{id} { allow read, write: if isAdmin(); }
            match /meta/{id}    { allow read: if true; allow write: if isAdmin(); }
          }
        }

3. MAKE YOURSELF THE ADMIN (one time)
   - Open the admin address and sign in with an account you created on the main
     site. It will say "not an administrator yet" and show your User ID.
   - Firebase console > Firestore Database > Start collection:
       Collection ID: admins   Document ID: your User ID (exactly)
       Field: role = owner      Save. Refresh the admin page.

4. IMPORT YOUR CURRENT DATA (one time)
   Admin > Settings > "Import current website data". After this the public
   website reads loads, trucks and news from the database, and everything you
   change in the admin goes live straight away.

5. OPTIONAL: open admin-config.js and put your public website address in
   SITE_URL so the admin shows a "View website" link.

DAILY USE
   Create / Edit / Delete on each page. "Draft" (loads, news) or "Hidden"
   (trucks) keeps an item off the website. Revenue > Record Revenue after you
   are paid. Settings > Download backup saves a copy of everything.

Preview with fake data (nothing is saved): add  ?demo=1  to the address.
