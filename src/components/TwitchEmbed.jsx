import React, { useEffect, useRef } from 'react';

const TwitchEmbed = ({
  channel,
  width = '100%',
  height = '480',
  autoplay = true,
  muted = false
}) => {
  const embedRef = useRef(null);

  useEffect(() => {
    if (!channel) return;

    // Load Twitch Embed Script
    const script = document.createElement('script');
    script.src = 'https://embed.twitch.tv/embed/v1.js';
    script.async = true;
    document.body.appendChild(script);

    script.onload = () => {
      if (window.Twitch && window.Twitch.Embed) {
        new window.Twitch.Embed(embedRef.current, {
          width: width,
          height: height,
          channel: channel,
          layout: 'video',
          autoplay: autoplay,
          muted: muted
        });
      }
    };

    return () => {
      if (document.body.contains(script)) {
        document.body.removeChild(script);
      }
    };
  }, [channel, width, height, autoplay, muted]);

  return (
    <div className="twitch-embed-container">
      <div ref={embedRef}></div>
    </div>
  );
};

export default TwitchEmbed;