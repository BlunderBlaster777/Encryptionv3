// encryptionwebapp/js/wallet.js
// wallet connection and public-key helpers

console.log("wallet.js LOADED");

// Make the account truly global
window.connectedAccount = null;


// Shorten address for UI
function shortAddress(addr) {
  return addr.slice(0, 6) + "..." + addr.slice(-4);
}

// Update the Connect Wallet button
function updateWalletUI() {
  const btn = document.getElementById("connectWalletBtn");
  const recoverBtn = document.getElementById("recoverBtn");
  if (!btn) return;

  if (window.connectedAccount) {
    btn.textContent = shortAddress(window.connectedAccount);
    btn.disabled = true;
    btn.classList.add("wallet-connected");
    if (recoverBtn) {
      recoverBtn.style.display = "inline-block";
    }
  } else {
    btn.textContent = "Connect Wallet";
    btn.disabled = false;
    btn.classList.remove("wallet-connected");
    if (recoverBtn) {
      recoverBtn.style.display = "none";
    }
  }
  const addrSpan = document.getElementById("walletAddress");

if (window.connectedAccount) {
  btn.style.display = "none";
  addrSpan.textContent = shortAddress(window.connectedAccount);
  addrSpan.style.display = "inline-block";
} else {
  btn.style.display = "inline-block";
  addrSpan.style.display = "none";
}


  // if Rabby is the provider, remind the user what the contract call does
  if (window.ethereum && window.ethereum.isRabby) {
    updateContractInfo('Rabby detected: when you encrypt, a transaction will be sent to the Sonic SaltRegistry contract and Rabby will show you the details.');
  }
}

// Connect wallet
async function connectWallet() {
  console.log("connectWallet() was called");

  if (!window.ethereum) {
    alert("No wallet detected. Please install Rabby.");
    return;
  }

  try {
    const accounts = await window.ethereum.request({
      method: "eth_requestAccounts"
    });

    console.log("eth_requestAccounts returned:", accounts);

    if (!accounts || accounts.length === 0) {
      console.log("No accounts returned — Rabby may still be locked");
      return;
    }

    window.connectedAccount = accounts[0];
    console.log("Connected:", window.connectedAccount);

    updateWalletUI();

  } catch (err) {
    console.error("Wallet connection failed:", err);
    alert("Wallet connection failed or was rejected.");
  }
}


// Rabby fires this when unlocking or switching accounts
if (window.ethereum) {
  window.ethereum.on("accountsChanged", (accounts) => {
    console.log("accountsChanged:", accounts);

    if (accounts.length > 0) {
      window.connectedAccount = accounts[0];
    } else {
      window.connectedAccount = null;
    }

    updateWalletUI();
  });

  // Fires when Rabby unlocks
  window.ethereum.on("connect", (info) => {
    console.log("Rabby connect event:", info);

    window.ethereum.request({ method: "eth_accounts" })
      .then((accounts) => {
        console.log("eth_accounts returned:", accounts);
        if (accounts.length > 0) {
          window.connectedAccount = accounts[0];
          updateWalletUI();
        }
      });
  });
}

// expose utilities globally
window.connectWallet = connectWallet;

// allow other modules to display a message about contract activity
function updateContractInfo(msg) {
  const el = document.getElementById('contractInfo');
  if (el) el.textContent = msg;
}
window.updateContractInfo = updateContractInfo;

// helper used by deriveKeyFromSalt (duplicate of encrypt.js version)
function arrayBufferToBase64(buf) {
  let binary = '';
  const bytes = new Uint8Array(buf);
  bytes.forEach((b) => (binary += String.fromCharCode(b)));
  return btoa(binary);
}

// helper constants for Sonic chain salt registry
// Sonic mainnet registry address (hard‑coded)
const SALT_CONTRACT_ADDRESS = "0x194cc49d17255995D9405462548301ad06e3aE06";
const SALT_CONTRACT_ABI = [
  "event SaltRecorded(address indexed user, bytes16 salt, uint256 timestamp)",
  "function recordSalt(bytes16 salt) external"
];

// recorder contract for full payload logging (deployed by user via Remix)
const RECORD_CONTRACT_ADDRESS = "0x8063a854A503F59AB82F7BFD83803847AE71cF58"; // replace after deployment
const RECORD_CONTRACT_ABI = [
  "event EncryptedLogged(address indexed user, bytes blob)",
  "function record(bytes blob) external"
];

// ensure ethers is loaded (dynamically if needed)
async function ensureEthers() {
  if (typeof ethers !== 'undefined') return;

  const urls = [
    'https://cdnjs.cloudflare.com/ajax/libs/ethers/5.7.2/ethers.umd.min.js',
    'https://unpkg.com/ethers@5.7.2/dist/ethers.umd.min.js',
    'https://cdn.jsdelivr.net/npm/ethers@5.7.2/dist/ethers.umd.min.js'
  ];

  for (const url of urls) {
    try {
      await new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = url;
        s.onload = () => resolve();
        s.onerror = () => reject(new Error(`failed to load ethers.js from ${url}`));
        document.head.appendChild(s);
      });

      if (typeof ethers !== 'undefined') return;
    } catch (e) {
      console.warn(e.message);
    }
  }

  throw new Error('unable to load ethers.js; all CDNs failed');
}


// record the provided 16‑byte salt on Sonic chain via the registry contract
window.recordSaltOnChain = async function(salt) {
  await ensureEthers();
  if (typeof ethers === 'undefined') {
    throw new Error('ethers.js library not available');
  }
  if (!window.ethereum) {
    throw new Error('No wallet detected');
  }
  if (!window.connectedAccount) {
    await connectWallet();
  }
  const provider = new ethers.providers.Web3Provider(window.ethereum, 'any');
  const signer = provider.getSigner();
  const contract = new ethers.Contract(SALT_CONTRACT_ADDRESS, SALT_CONTRACT_ABI, signer);
  const hexSalt = ethers.utils.hexlify(salt);
  if (hexSalt.length !== 34) throw new Error('salt must be 16 bytes');
  const tx = await contract.recordSalt(hexSalt);
  return tx.wait();
};

// log entire encrypted payload blob to chain using the recorder contract
window.logEncryptedOnChain = async function(blobBytes) {
  await ensureEthers();
  if (typeof ethers === 'undefined') {
    throw new Error('ethers.js library not available');
  }
  if (!window.ethereum) {
    throw new Error('No wallet detected');
  }
  if (!window.connectedAccount) {
    await connectWallet();
  }
  const provider = new ethers.providers.Web3Provider(window.ethereum, 'any');
  const signer = provider.getSigner();
  const contract = new ethers.Contract(RECORD_CONTRACT_ADDRESS, RECORD_CONTRACT_ABI, signer);
  // blobBytes should be a Uint8Array or ArrayBuffer
  const tx = await contract.record(blobBytes);
  return tx.wait();
};

// derive an AES key from a wallet signature on the provided salt
// usages is array of permitted operations, e.g. ['encrypt','decrypt']
window.deriveKeyFromSalt = async function(salt, usages = ['encrypt','decrypt']) {
  if (!window.ethereum) {
    throw new Error('No wallet detected');
  }
  if (!window.connectedAccount) {
    await connectWallet();
  }
  const msg = `ENCRYPTION SALT:${arrayBufferToBase64(salt)}`;
  let sig;
  try {
    sig = await ethereum.request({ method: 'personal_sign', params: [msg, window.connectedAccount] });
  } catch (err) {
    throw new Error('Signature request failed');
  }
  // best effort deterministic check
  try {
    const sig2 = await ethereum.request({ method: 'personal_sign', params: [msg, window.connectedAccount] });
    if (sig !== sig2) {
      console.warn('Signature was nondeterministic; decryption may fail.');
    }
  } catch {}
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(sig));
  return await crypto.subtle.importKey('raw', hash, { name: 'AES-GCM' }, false, usages);
};
