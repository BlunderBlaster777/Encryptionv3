# Web3 File Locker

A sleek, space‑themed browser app to encrypt/decrypt files using your Ethereum-compatible wallet. The key is derived from a wallet signature over a random salt, ensuring that only you can decrypt. The interface begins with a carefully designed landing page – fixed rounded header, full‑viewport hero with stars, animated info‑card and clear call‑to‑action – and flows into a dedicated locker page, all styled in a polished dark/neo‑blue/space theme suitable for commercial presentation.

## Features

- Encrypt any file with AES-GCM; produce `.enc.json` container.
- Decrypt by signing the same salt with the same wallet.
- Automatically publish the salt to a Sonic-chain registry contract for tamper-proof audit.
- Verify the salt against on-chain records during decryption (read-only lookup).
- Modern Web3-themed UI with dark styling.

## Integration with Sonic Chain

The registry contract has already been deployed to Sonic mainnet at `0x194cc49d17255995D9405462548301ad06e3aE06`. You may also deploy the accompanying `Recorder` contract (see `contracts/Recorder.sol`) to Sonic or another chain. After deployment, update `js/wallet.js` with `RECORD_CONTRACT_ADDRESS`.

When you encrypt a file the salt is automatically recorded on chain – Rabby will show a transaction request describing the contract and method. In addition the full encrypted payload (filename, iv, cipher, salt) is logged to the recorder contract as an event. This lets you later recover a lost `.enc.json` file by fetching the event and saving its data as a new file. During decryption the app will always look up the salt (no signature required).

## Usage

1. Open `index.html` in a Web3-capable browser (MetaMask, Rabby, etc.).
2. The homepage presents an overview and a "Launch Locker" button – click it.
3. (First time only) deploy `contracts/Recorder.sol` via Remix to Sonic or your preferred EVM. Copy the deployed address and paste it into `js/wallet.js` as `RECORD_CONTRACT_ADDRESS`.
4. On the locker page, connect your wallet and follow the prompts.
5. Select a file and click **Encrypt**. Approve the signature prompt (Rabby will also prompt you to sign the transaction recording the salt, and another transaction recording the full payload if you enabled logging).
6. Download the generated `.enc.json` file.
7. (Optional) if you lose the file, click **Recover from Chain** after connecting your wallet; it will provide download links for any logged payloads.
8. To decrypt, select the `.enc.json` file and click **Decrypt**; the app will automatically verify the salt on chain.

## Security Notes

- Salt, IV, and ciphertext are public. Protect your wallet's private key.
- Recording on chain only makes the salt auditable, not secret; the UI does this automatically using the hard-coded contract.
- The scheme is ad-hoc and not formally audited; use at your own risk.

## Dependencies

- [ethers.js](https://docs.ethers.io/)
- [MetaMask eth-sig-util](https://www.npmjs.com/package/@metamask/eth-sig-util)

## License

MIT