
# FriendZone Audio Backend

This backend service provides a simple API to stream audio directly from YouTube videos. It's designed to work with the FriendZone chat app to enable real-time, background music playback.

## How It Works

The server has one main endpoint: `/stream/:videoId`.

When you make a GET request to `https://your-backend-url.com/stream/dQw4w9WgXcQ`, the server uses the `ytdl-core` library to:
1. Fetch information about the YouTube video with the ID `dQw4w9WgXcQ`.
2. Find the highest quality audio-only stream available.
3. Pipe that audio stream directly back to the client (the FriendZone app).

This allows the app's `<audio>` player to play the track without needing to download the entire file.

---

## 1. How to Run Locally

To test the server on your own computer before deploying it.

**Prerequisites:**
- You must have [Node.js](https://nodejs.org/) (version 18.x or later) installed.

**Steps:**
1. Open your terminal or command prompt.
2. Navigate into this `backend` directory:
   ```bash
   cd backend
   ```
3. Install the necessary dependencies:
   ```bash
   npm install
   ```
4. Start the server:
   ```bash
   node server.js
   ```

If successful, you will see the message: `Server is listening on port 3002`. You can now access the server at `http://localhost:3002`.

---

## 2. How to Host Online for Free (using Render)

To make your backend accessible to your app, you need to host it online. Render.com offers a free tier that is perfect for this.

**Steps:**
1. **Push to GitHub:**
   - Create a new, public repository on [GitHub](https://github.com/).
   - Upload the `backend` folder (containing `server.js`, `package.json`, and this `README.md`) to that repository.

2. **Sign Up for Render:**
   - Go to [Render.com](https://render.com/) and create a free account, preferably by linking your GitHub account.

3. **Create a New Web Service:**
   - On your Render dashboard, click **"New +"** and then select **"Web Service"**.
   - Connect the GitHub repository you just created.

4. **Configure the Service:**
   - **Name:** Give your service a unique name (e.g., `friendzone-audio-backend`).
   - **Root Directory:** Leave this blank if your repository *only* contains the backend files. If your repository contains the whole project, set this to `backend`.
   - **Branch:** `main` (or your default branch).
   - **Runtime:** `Node`.
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Plan:** Select the **Free** plan.

5. **Deploy:**
   - Click **"Create Web Service"**. Render will automatically pull your code, install dependencies, and start your server.
   - The first deployment might take a few minutes.

6. **Get Your URL:**
   - Once deployment is complete, Render will provide you with a public URL for your service at the top of the page (e.g., `https://friendzone-audio-backend.onrender.com`). **Copy this URL!**

---

## 3. How to Connect the Frontend App

After your backend is hosted and you have the URL, you need to update your FriendZone app to use it. This will replace the placeholder sample audio with the real audio from YouTube.

#### **File 1: `components/screens/MusicManagerScreen.tsx`**

This change ensures that when you add a new song, it doesn't store a placeholder URL. The URL will be constructed on-the-fly in the music player instead.

**Find this function:**
```typescript
const handleAddSong = async (songData: Omit<Song, 'id' | 'audioUrl'>) => {
    if (!selectedPlaylist) return;
    try {
        const completeSongData: Omit<Song, 'id'> = {
            ...songData,
            // Using a placeholder audio URL to enable background playback feature.
            // A backend service would be needed to get real audio streams from YouTube.
            audioUrl: 'https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3',
        };
        await db.collection('music_playlists').doc(selectedPlaylist.id)
          .collection('songs').add(completeSongData);
// ...
```

**Replace it with this code:**
```typescript
const handleAddSong = async (songData: Omit<Song, 'id' | 'audioUrl'>) => {
    if (!selectedPlaylist) return;
    try {
        // The audioUrl is no longer needed here, as it will be constructed in the player.
        // We only save the metadata to Firestore.
        const completeSongData: Omit<Song, 'id' | 'audioUrl'> & { audioUrl: string } = {
            ...songData,
            audioUrl: '', // Save an empty string or remove this line entirely
        };
        await db.collection('music_playlists').doc(selectedPlaylist.id)
          .collection('songs').add(completeSongData);
    } catch (error) {
        console.error("Error adding song:", error);
        alert("Failed to add song. Make sure you are the designated admin.");
    }
};
```

#### **File 2: `components/screens/AssistantScreen.tsx`**

This is the most important change. It tells the music player to use your live backend URL to get the audio stream.

**First, add your backend URL at the top of the file:**
```typescript
import { db } from '../../firebaseConfig.ts';

const YOUR_BACKEND_URL = 'https://YOUR_RENDER_URL.onrender.com'; // <-- PASTE YOUR RENDER URL HERE

type SongWithId = Song & { id: string };
// ...
```

**Next, find the `MusicPlayer` component and its `useEffect` hook:**
```typescript
const MusicPlayer: React.FC<{ /* ... */ }> = React.memo(({ /* ... */ }) => {
    //...
    useEffect(() => {
        const audioElement = audioRef.current;
        if (audioElement && currentTrack) {
            audioElement.src = currentTrack.audioUrl; // This is the line we will change
            audioElement.play()
                .then(() => setIsPlaying(true))
                //...
        }
        //...
    }, [currentTrack]);
// ...
```

**Replace that `useEffect` with this new version:**
```typescript
useEffect(() => {
    const audioElement = audioRef.current;
    if (audioElement && currentTrack) {
        // Construct the full audio stream URL using your backend and the song's YouTube ID
        audioElement.src = `${YOUR_BACKEND_URL}/stream/${currentTrack.youtubeVideoId}`;
        
        const playPromise = audioElement.play();
        if (playPromise !== undefined) {
            playPromise.then(() => {
                setIsPlaying(true);
            }).catch(error => {
                console.error("Audio playback failed:", error);
                setIsPlaying(false);
                // Optional: alert the user that the song could not be played
                // alert(`Could not play "${currentTrack.title}". It might be restricted.`);
                playNextTrack(); // Automatically skip to the next track on error
            });
        }
    }
    return () => {
         if (audioElement) {
            audioElement.pause();
            audioElement.src = ''; // Clean up source
         }
    }
}, [currentTrack, playNextTrack]);
```

That's it! After making these changes, your app will be fully functional, streaming any song you add directly from your own backend service.
