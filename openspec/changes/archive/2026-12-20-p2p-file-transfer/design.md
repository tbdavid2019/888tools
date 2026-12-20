## Context

Users want a fast and private way to share files directly with one another without size constraints. WebRTC is the industry standard for this. `it-tools` currently lacks a P2P transfer tool. We will add a tool that leverages `peerjs` for easy signaling, along with file chunking to handle large files effectively in the browser.

## Goals / Non-Goals

**Goals:**
- Provide a tool to transfer files of arbitrary size directly between two browsers.
- Ensure end-to-end encryption (native to WebRTC).
- Support automatic signaling via `peerjs` (including `?connect=<peerId>` shareable URLs).
- Handle backpressure during file chunking to prevent memory bloat.

**Non-Goals:**
- Manual copy-paste SDP/ICE fallback signaling (deferred; not implemented in the current release).
- Group file transfer (1-to-many).
- Persistent file hosting.
- Advanced file system directory transfer (only single/multiple discrete files).

## Decisions

- **Signaling Server:** We use `peerjs` to abstract WebRTC SDP/ICE negotiation and support `?connect=<peerId>` share links. Manual copy-paste SDP/ICE signaling is deferred.
- **File Chunking:** Files are sliced using `Blob.slice()` into 16 KB chunks (`CHUNK_SIZE = 16384`). The sender checks `RTCDataChannel.bufferedAmount` against a 64 KB threshold (`MAX_BUFFER = 65536`) and waits 30 ms when exceeded.
- **File Assembly:** The receiver collects `ArrayBuffer` chunks in memory and calls `new Blob(chunks, { type: expectedFileType })` + `URL.createObjectURL()` to trigger download once `{ type: 'transfer-complete' }` arrives, then revokes the object URL.

## Risks / Trade-offs

- **Risk:** Large files might crash the browser if chunking is not properly throttled.
  **Mitigation:** Implemented backpressure checking `bufferedAmount > 65536` (64 KB) with a 30 ms retry pause.
- **Risk:** `peerjs` public server might be unstable or blocked in some networks.
  **Mitigation:** Accepted trade-off for v1; manual SDP/ICE signaling remains a future enhancement if needed.