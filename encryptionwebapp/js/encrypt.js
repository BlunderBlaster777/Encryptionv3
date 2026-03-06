// encryptionwebapp/js/encrypt.js
// ========================================
// FILE ENCRYPTION (signature-based)
// Requires the user to sign a message with their wallet to derive
// an AES key. The same signature (deterministic) is needed for
// decryption.
// ========================================

// helpers for base64 conversions
function arrayBufferToBase64(buf) {
  let binary = '';
  const bytes = new Uint8Array(buf);
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

// deriveKeyFromSalt is provided globally by wallet.js

async function encryptFile() {
  const fileInput = document.getElementById("encryptInput");
  if (!fileInput.files.length) {
    alert("Select a file first");
    return;
  }

  const encryptBtn = document.getElementById('encryptBtn');
  encryptBtn.disabled = true;
  encryptBtn.textContent = 'Encrypting...';

  try {
    // ensure wallet is connected before requesting signature
    if (!window.connectedAccount) {
      try {
        await connectWallet();
      } catch {}
    }
    if (!window.connectedAccount) {
      alert('Please connect your wallet before encrypting');
      return;
    }
    if (!window.ethereum) {
      alert('Ethereum provider not found');
      return;
    }

    const file = fileInput.files[0];
    const fileBuffer = await file.arrayBuffer();

    // always require a wallet signature to derive the AES key
    const salt = crypto.getRandomValues(new Uint8Array(16));
    let aesKey;
    try {
      // explicitly request an encryption-capable key
      aesKey = await deriveKeyFromSalt(salt, ['encrypt']);
      console.log('signature obtained, derived key:', aesKey);
    } catch (err) {
      console.error('deriveKeyFromSalt error', err);
      alert('Failed to derive encryption key: ' + err.message);
      return;
    }
    console.log('derived AES key usages:', aesKey.usages);
    if (!aesKey.usages.includes('encrypt')) {
      alert('Derived key does not permit encryption. Please retry or check wallet compatibility.');
      return;
    }

    const iv = crypto.getRandomValues(new Uint8Array(12));
    let cipherBuf;
    try {
      cipherBuf = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, aesKey, fileBuffer);
    } catch (err) {
      console.error('crypto.subtle.encrypt error', err);
      alert('Encryption failed: ' + (err.message || err));
      return;
    }

    const payload = {
      version: 1,
      filename: file.name,
      iv: arrayBufferToBase64(iv),
      cipher: arrayBufferToBase64(cipherBuf),
      salt: arrayBufferToBase64(salt),
    };

    // always record the salt on Sonic chain; Rabby will display the transaction details
    try {
      console.log('sending salt to chain...');
      if (typeof updateContractInfo === 'function') {
        updateContractInfo('Recording salt to Sonic contract – please confirm in Rabby.');
      }
      await window.recordSaltOnChain(salt);
      console.log('salt recorded');
      if (typeof updateContractInfo === 'function') {
        updateContractInfo('Salt successfully recorded on chain.');
      }
    } catch (err) {
      console.error('chain recording failed', err);
      alert('Warning: failed to record salt on chain: ' + err.message);
      if (typeof updateContractInfo === 'function') {
        updateContractInfo('Chain recording failed: ' + err.message);
      }
    }

    // additionally, emit the full encrypted payload blob for recovery
    try {
      console.log('logging full payload…');
      if (typeof updateContractInfo === 'function') {
        updateContractInfo('Logging payload to recorder contract – confirm in Rabby.');
      }
      const json = JSON.stringify(payload);
      const bytes = new Uint8Array(new TextEncoder().encode(json));
      await window.logEncryptedOnChain(bytes);
      console.log('payload logged');
      if (typeof updateContractInfo === 'function') {
        updateContractInfo('Payload successfully logged on chain.');
      }
    } catch (err) {
      console.error('payload logging failed', err);
      // do not alert – not critical
      if (typeof updateContractInfo === 'function') {
        updateContractInfo('Payload logging failed: ' + err.message);
      }
    }

    const blob = new Blob([JSON.stringify(payload)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.getElementById('downloadEncrypted');
    link.href = url;
    link.download = file.name + '.enc.json';
    link.style.display = 'inline';
    link.textContent = 'Download Encrypted File';

    console.log('encryption successful, payload size:', payload.cipher.length);
  } finally {
    // always re-enable button regardless of outcome
    encryptBtn.disabled = false;
    encryptBtn.textContent = 'Encrypt (wallet signature required)';
  }
}

window.encryptFile = encryptFile;