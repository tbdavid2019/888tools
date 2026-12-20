# p2p-file-transfer Specification

## Purpose

Enable direct, browser-to-browser file transfer over WebRTC DataChannels using PeerJS signaling without intermediary file storage.

## Requirements

### Requirement: Connect to a Peer via PeerJS
The system SHALL assign each session a PeerJS connection ID and allow peers to establish a direct WebRTC DataChannel by entering a peer ID or opening a shareable `?connect=<peerId>` link. Manual copy-paste SDP/ICE signaling is out of scope for the current release.

#### Scenario: Generate shareable PeerJS link
- **WHEN** the user opens the tool and the PeerJS session finishes registering
- **THEN** the system displays the session peer ID and a copyable `?connect=<peerId>` URL

#### Scenario: Connect using peer ID or share link
- **WHEN** a peer enters a valid target peer ID (or opens a URL containing `?connect=<peerId>`)
- **THEN** the system initiates a PeerJS WebRTC DataChannel connection and exchanges a `{ type: 'handshake', name }` device-name message

### Requirement: File Transfer Consent Handshake
The system SHALL send file metadata for receiver approval before transmitting binary file chunks.

#### Scenario: Receiver accepts incoming file
- **WHEN** the sender selects or drops a file and the receiver accepts the `{ type: 'file-request', name, size, mimeType }` prompt
- **THEN** the receiver replies with `{ type: 'file-response', accepted: true }` and the sender begins streaming chunks

#### Scenario: Receiver declines incoming file
- **WHEN** the receiver declines the incoming file request
- **THEN** the receiver replies with `{ type: 'file-response', accepted: false }` and the sender returns to idle without sending file bytes

### Requirement: Chunked Sending with Backpressure Control
The system SHALL slice accepted files into 16 KB chunks (`CHUNK_SIZE = 16384`) using `Blob.slice()` and pause transmission when `RTCDataChannel.bufferedAmount` exceeds 64 KB (`MAX_BUFFER = 65536`).

#### Scenario: Backpressure pauses chunk transmission
- **WHEN** the DataChannel `bufferedAmount` exceeds 64 KB during sending
- **THEN** the sender waits 30 ms before retrying the next chunk while updating sender progress percentage

### Requirement: Chunk Reception and Automatic Download
The system SHALL accumulate incoming binary chunks, display percentage progress, and assemble and download the complete file upon completion.

#### Scenario: Complete file reassembly and cleanup
- **WHEN** the sender transmits `{ type: 'transfer-complete' }` after the final chunk
- **THEN** the receiver assembles all received `ArrayBuffer` chunks into a `Blob` with the requested MIME type, triggers an automatic download using the original filename, and revokes the temporary object URL
