"use strict";

const crypto = require("node:crypto");
const { Firestore } = require("@google-cloud/firestore");
const { Storage } = require("@google-cloud/storage");
const { createFirebaseCliGoogleCredentials } = require("./firebase-cli-admin-credential");

const PROJECT_ID = "dlegal-7678-c7a28";
const APP_STATE_PATH = "dlegal/app_state";
const STORAGE_BUCKET = "dlegal-7678-c7a28.firebasestorage.app";

function parseArguments(args) {
  const apply = args.includes("--apply");
  const dryRun = args.includes("--dry-run") || !apply;
  const firebaseCliAuth = args.includes("--firebase-cli-auth");
  return { apply, dryRun, firebaseCliAuth };
}

function projectMarkerIdForProject(projectId) {
  const normalized = String(projectId || "").trim();
  const base64 = Buffer.from(normalized, "utf8").toString("base64")
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/, "");
  return `active_${base64}`;
}

async function migrateStoragePaths() {
  const options = parseArguments(process.argv.slice(2));
  console.log(`=== CHUẨN HÓA ĐƯỜNG DẪN FIREBASE STORAGE (${options.apply ? "APPLY" : "DRY-RUN"}) ===`);

  let credentials;
  if (options.firebaseCliAuth) {
    credentials = createFirebaseCliGoogleCredentials();
  }

  const firestore = new Firestore({ projectId: PROJECT_ID, credentials });
  const storage = new Storage({ projectId: PROJECT_ID, credentials });
  const bucket = storage.bucket(STORAGE_BUCKET);

  const stateRef = firestore.doc(APP_STATE_PATH);
  const stateSnap = await stateRef.get();
  if (!stateSnap.exists) {
    throw new Error(`Không tìm thấy document ${APP_STATE_PATH}`);
  }

  const stateData = stateSnap.data();
  const projects = stateData.projects || [];
  const currentRevision = stateData.revision || 0;
  console.log(`Tìm thấy ${projects.length} dự án trong app_state (Revision ${currentRevision}).`);

  const [allFiles] = await bucket.getFiles({ prefix: "private/projects/" });
  console.log(`Tìm thấy ${allFiles.length} tệp trong bucket prefix 'private/projects/'.`);
  allFiles.forEach(f => console.log(`  - Hiện có: ${f.name}`));

  let stateModified = false;
  const activeReferencedStoragePaths = new Set();

  for (const project of projects) {
    const projId = String(project.id);
    const code = String(project.code || "").trim();
    const shortName = String(project.shortName || "").trim();
    const cleanCode = code.replace(/[^a-zA-Z0-9_-]+/g, "");
    const cleanShort = shortName.replace(/[^a-zA-Z0-9_-]+/g, "");

    const targetFolder = (cleanCode && cleanShort)
      ? `${cleanCode}_${cleanShort}`
      : (cleanCode || cleanShort || projId);

    console.log(`\nKiểm tra Dự án [${code || projId}] (${shortName || "Không có tên viết tắt"}): Target folder = 'private/projects/${targetFolder}/'`);

    // 1. Kiểm tra Logo
    if (project.logo && typeof project.logo === "object" && project.logo.storagePath) {
      const currentPath = String(project.logo.storagePath);
      const isTargetFormat = currentPath.startsWith(`private/projects/${targetFolder}/identity/logo_${targetFolder}_`);

      if (isTargetFormat) {
        console.log(`  Logo: [OK] Đã đúng định dạng chuẩn: ${currentPath}`);
        activeReferencedStoragePaths.add(currentPath);
        if (project.logoUrl && project.logo?.url && project.logoUrl !== project.logo.url) {
          project.logoUrl = project.logo.url;
          stateModified = true;
        }
      } else {
        console.log(`  Logo: [CẦN CHUYỂN] Hiện tại: ${currentPath}`);
        const path = require("node:path");
        const baseName = path.basename(currentPath);
        const extMatch = baseName.match(/\.([a-zA-Z0-9]+)$/);
        const ext = extMatch ? extMatch[1].toLowerCase() : "jpg";
        
        // Trích xuất timestamp từ tên file cũ nếu có
        const tsMatch = baseName.match(/(\d{13})/);
        const timestamp = tsMatch ? tsMatch[1] : Date.now();
        const targetFileName = `logo_${targetFolder}_${timestamp}.${ext}`;
        const targetStoragePath = `private/projects/${targetFolder}/identity/${targetFileName}`;

        const sourceFile = bucket.file(currentPath);
        const [exists] = await sourceFile.exists();

        if (!exists) {
          const targetFile = bucket.file(targetStoragePath);
          const [targetExists] = await targetFile.exists();
          if (targetExists) {
            console.log(`  File đã tồn tại ở đích: ${targetStoragePath}. Tiến hành cập nhật Firestore app_state.`);
            const [targetMetadata] = await targetFile.getMetadata();
            const downloadToken = targetMetadata.metadata?.firebaseStorageDownloadTokens || crypto.randomUUID();
            const newDownloadUrl = `https://firebasestorage.googleapis.com/v0/b/${STORAGE_BUCKET}/o/${encodeURIComponent(targetStoragePath)}?alt=media&token=${downloadToken}`;

            project.logo = {
              ...project.logo,
              name: targetFileName,
              storagePath: targetStoragePath,
              url: newDownloadUrl,
              src: newDownloadUrl,
              downloadUrl: newDownloadUrl,
              contentType: targetMetadata.contentType || "image/jpeg"
            };
            project.logoUrl = newDownloadUrl;
            if (project.logo_url) project.logo_url = newDownloadUrl;

            activeReferencedStoragePaths.add(targetStoragePath);
            stateModified = true;
          } else {
            console.warn(`  [CẢNH BÁO] Cả file nguồn và file đích đều không tồn tại!`);
          }
        } else {
          const [sourceMetadata] = await sourceFile.getMetadata();
          console.log(`    -> Đường dẫn mới: ${targetStoragePath}`);

          const downloadToken = crypto.randomUUID();
          const newDownloadUrl = `https://firebasestorage.googleapis.com/v0/b/${STORAGE_BUCKET}/o/${encodeURIComponent(targetStoragePath)}?alt=media&token=${downloadToken}`;

          if (options.apply) {
            // Copy sang path mới
            await sourceFile.copy(bucket.file(targetStoragePath));
            await bucket.file(targetStoragePath).setMetadata({
              contentType: sourceMetadata.contentType || "image/jpeg",
              metadata: {
                projectId: projId,
                projectMarkerId: projectMarkerIdForProject(projId),
                originalName: sourceMetadata.metadata?.originalName || targetFileName,
                uploaderUid: sourceMetadata.metadata?.uploaderUid || "dlegal-migration",
                classification: "internal",
                firebaseStorageDownloadTokens: downloadToken
              }
            });
            console.log(`    -> Đã tạo file mới tại: ${targetStoragePath}`);

            // Xóa file cũ nếu khác targetStoragePath
            if (currentPath !== targetStoragePath) {
              await sourceFile.delete();
              console.log(`    -> Đã xóa file cũ: ${currentPath}`);
            }
          }

          // Cập nhật thông tin trong project object
          project.logo = {
            ...project.logo,
            name: targetFileName,
            storagePath: targetStoragePath,
            url: newDownloadUrl,
            src: newDownloadUrl,
            downloadUrl: newDownloadUrl,
            contentType: sourceMetadata.contentType || "image/jpeg"
          };
          project.logoUrl = newDownloadUrl;
          if (project.logo_url) project.logo_url = newDownloadUrl;

          activeReferencedStoragePaths.add(targetStoragePath);
          stateModified = true;
        }
      }
    }
  }

  // 2. Dọn dẹp các tệp mồ côi
  console.log("\nKiểm tra tệp mồ côi (Orphan files)...");
  const [remainingFiles] = await bucket.getFiles({ prefix: "private/projects/" });
  for (const file of remainingFiles) {
    if (!activeReferencedStoragePaths.has(file.name)) {
      if (file.name.includes("/1787626176372/") || file.name.includes("/1787706778053/") || file.name.includes("/1787711651939/")) {
        console.log(`  - Xóa tệp thừa/mồ côi: ${file.name}`);
        if (options.apply) {
          await file.delete({ ignoreNotFound: true }).catch(e => console.log(`    (Bỏ qua lỗi xóa: ${e.message})`));
          console.log(`    -> Đã xóa ${file.name}`);
        }
      } else {
        console.log(`  - Giữ lại tệp (ngoài danh sách quét): ${file.name}`);
      }
    }
  }

  // 3. Cập nhật Firestore app_state nếu có thay đổi
  if (stateModified) {
    const nextRevision = currentRevision + 1;
    console.log(`\nCập nhật Firestore ${APP_STATE_PATH} sang Revision ${nextRevision}...`);
    if (options.apply) {
      await stateRef.set({
        ...stateData,
        projects,
        revision: nextRevision,
        updatedAt: new Date()
      }, { merge: false });
      console.log("-> Đã lưu thành công app_state mới lên Firestore!");
    } else {
      console.log("[DRY-RUN] Bỏ qua ghi Firestore.");
    }
  } else {
    console.log("\nKhông có thay đổi nào cần cập nhật vào app_state.");
  }

  console.log("\n=== HOÀN TẤT KIỂM TRA & CHUẨN HÓA ===");
}

migrateStoragePaths().catch(err => {
  console.error("Lỗi khi chạy migrateStoragePaths:", err);
  process.exit(1);
});
