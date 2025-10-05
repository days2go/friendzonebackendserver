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
    
    // Prioritize audio-only formats, sorting by bitrate to get the best quality
    const audioFormats = ytdl.filterFormats(info.formats, 'audioonly')
      .sort((a, b) => (b.audioBitrate || 0) - (a.audioBitrate || 0));
    
    if (audioFormats.length === 0) {
      console.log(`No audio-only formats found for video ID ${videoId}`);
      return res.status(404).send({ error: 'No audio-only format found for this video.' });
    }

    // Select the best available format (the first one after sorting)
    const format = audioFormats[0];
    console.log(`Streaming video ID ${videoId} with format:`, { 
      itag: format.itag, 
      container: format.container, 
      quality: format.audioQuality,
      bitrate: format.audioBitrate 
    });

    // Dynamically set the correct MIME type based on the container
    const mimeType = format.container === 'mp4' ? 'audio/mp4' : `audio/${format.container}`;
    
    res.setHeader('Content-Type', mimeType);
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'no-cache'); // Prevent browser caching issues
    if (format.contentLength) {
      res.setHeader('Content-Length', format.contentLength);
    }

    const stream = ytdl(videoUrl, { format: format });
    
    // Add error handling directly on the stream
    stream.on('error', (err) => {
      console.error(`Stream error for video ID ${videoId}:`, err.message);
      // Check if headers have been sent. If not, we can send an error status.
      if (!res.headersSent) {
        res.status(500).send({ error: 'Failed to start the audio stream.' });
      }
    });
    
    // Pipe the audio stream directly to the client's response
    stream.pipe(res);

  } catch (error) {
    console.error(`Error processing video ID ${videoId}:`, error.message);
    res.status(500).send({ error: 'An internal error occurred while fetching the audio stream.' });
  }
});

app.listen(PORT, () => {
  console.log(`Server is listening on port ${PORT}`);
});
