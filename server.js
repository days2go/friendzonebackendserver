const express = require('express');
const ytdl = require('ytdl-core');
const cors = require('cors');

const app = express();
// Use a different port to avoid conflict with the file-upload server (which might use 3001)
const PORT = process.env.PORT || 3002;

// Enable Cross-Origin Resource Sharing for all routes
app.use(cors());

// Health check endpoint to verify that the server is running
app.get('/', (req, res) => {
  res.send('FriendZone Audio Service is running!');
});

// The main endpoint for streaming audio from a YouTube video
app.get('/stream/:videoId', async (req, res) => {
  const { videoId } = req.params;

  // Validate the provided YouTube video ID
  if (!ytdl.validateID(videoId)) {
    return res.status(400).send({ error: 'Invalid YouTube Video ID' });
  }

  const videoUrl = `https://www.youtube.com/watch?v=${videoId}`;

  try {
    // Get video info to find available formats
    const info = await ytdl.getInfo(videoUrl);
    
    // Filter for audio-only formats
    const audioFormats = ytdl.filterFormats(info.formats, 'audioonly');
    
    if (audioFormats.length === 0) {
      return res.status(404).send({ error: 'No audio-only format found for this video.' });
    }

    // Choose the best available audio format
    const format = ytdl.chooseFormat(audioFormats, { quality: 'highestaudio' });

    // Set response headers for audio streaming
    res.setHeader('Content-Type', 'audio/webm'); // ytdl-core often provides webm or m4a
    res.setHeader('Accept-Ranges', 'bytes');
    if (format.contentLength) {
      res.setHeader('Content-Length', format.contentLength);
    }
    
    // Pipe the audio stream directly to the client's response
    ytdl(videoUrl, { format: format }).pipe(res);

  } catch (error) {
    console.error(`Error streaming video ID ${videoId}:`, error.message);
    res.status(500).send({ error: 'An internal error occurred while fetching the audio stream.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});
