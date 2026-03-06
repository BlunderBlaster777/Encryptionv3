// encryptionwebapp/js/decrypt.js
// ========================================
// FILE DECRYPTION (signature-based)
// Decryption requires signing the original salt again; the derived
// key must match the one used during encryption.
// ========================================

function base64ToArrayBuffer(b64) {
  const binary = atob(b64);
  const len = binary.length;
  const buf = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    buf[i] = binary.charCodeAt(i);
  }
  return buf.buffer;
}

// deriveKeyFromSalt is provided globally by wallet.js

async function decryptFile() {
  const fileInput = document.getElementById("decryptInput");
  if (!fileInput.files.length) {
    alert("Select an encrypted file");
    return;
  }

  const file = fileInput.files[0];

  if (!file.name.toLowerCase().endsWith('.enc.json')) {
    alert('Please select a .enc.json file created by this app (encrypt your file first).');
    return;
  }

  const text = await file.text();
  let payload;
  try {
    payload = JSON.parse(text);
  } catch (err) {
    alert("Invalid file format");
    return;
  }

  if (payload.version !== 1) {
    alert("Unsupported file version");
    return;
  }

  const iv = base64ToArrayBuffer(payload.iv);
  const cipherBuf = base64ToArrayBuffer(payload.cipher);

  if (!payload.salt) {
    alert('Missing salt – file was not created with signature-based encryption');
    return;
  }

  const salt = base64ToArrayBuffer(payload.salt);

  // Optional salt verification — now silent on failure
  try {
    if (typeof updateContractInfo === 'function') {
      updateContractInfo('Verifying salt against Sonic contract...');
    }

    const provider = new ethers.providers.Web3Provider(window.ethereum, 'any');
    const contract = new ethers.Contract(
      SALT_CONTRACT_ADDRESS,
      SALT_CONTRACT_ABI,
      provider
    );

    const hexSalt = ethers.utils.hexlify(salt);
    const filter = contract.filters.SaltRecorded(null, hexSalt);
    const events = await contract.queryFilter(filter, 0, 'latest');

    if (events.length === 0) {
      console.warn('Salt not found on-chain (non-critical).');
    }

    console.log('chain salt events', events);

    if (typeof updateContractInfo === 'function') {
      updateContractInfo('Salt verification complete.');
    }

  } catch (err) {
    console.warn('Salt verification skipped:', err.message);
    if (typeof updateContractInfo === 'function') {
      updateContractInfo('Salt verification skipped.');
    }
    // continue silently
  }

  let aesKey;
  try {
    aesKey = await deriveKeyFromSalt(salt, ['decrypt']);
  } catch (err) {
    alert(err.message);
    return;
  }

  console.log('derived AES key usages for decryption:', aesKey.usages);

  if (!aesKey.usages.includes('decrypt')) {
    alert('Derived key does not permit decryption; cannot proceed.');
    return;
  }

  let decrypted;
  try {
    decrypted = await crypto.subtle.decrypt(
      { name: 'AES-GCM', iv: new Uint8Array(iv) },
      aesKey,
      cipherBuf
    );
  } catch (err) {
    alert('Decryption failed — wrong wallet or corrupted file');
    return;
  }

  const blob = new Blob([decrypted]);
  const url = URL.createObjectURL(blob);

  const link = document.getElementById("downloadDecrypted");
  link.href = url;
  link.download = payload.filename || file.name.replace('.enc.json', '');
  link.style.display = "inline";
  link.textContent = "Download Decrypted File";
}

window.decryptFile = decryptFile;


// ======================================================
// RECOVERY FROM CHAIN
// ======================================================

async function recoverFromChain() {
  await ensureEthers();

  if (!window.ethereum) {
    alert('No wallet provider');
    return;
  }

  if (!window.connectedAccount) {
    await connectWallet();
  }

  const provider = new ethers.providers.Web3Provider(window.ethereum, 'any');
  const rec = new ethers.Contract(RECORD_CONTRACT_ADDRESS, RECORD_CONTRACT_ABI, provider);
  const filter = rec.filters.EncryptedLogged(window.connectedAccount);

  let events;
  try {
    events = await rec.queryFilter(filter, 0, 'latest');
  } catch (err) {
    alert('Failed to query chain: ' + err.message);
    return;
  }

  if (events.length === 0) {
    alert('No logged payloads found for this account.');
    return;
  }

  const list = document.getElementById("recoveryList");
  const emptyMsg = document.getElementById("recoveryEmpty");

  events.forEach((e, idx) => {
    const json = ethers.utils.toUtf8String(e.args.blob);

    let payload;
    try {
      payload = JSON.parse(json);
    } catch {
      console.warn("Invalid payload JSON in event", idx);
      return;
    }

    const originalName = payload.filename || `recovered_${idx+1}.bin`;

    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const link = document.createElement('a');
    link.href = url;
    link.download = originalName + '.enc.json';
    link.textContent = `Recovered: ${originalName}`;
    link.className = "recovery-item";

    list.appendChild(link);
  });

  emptyMsg.style.display = "none";
}

