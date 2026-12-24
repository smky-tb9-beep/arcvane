#!/bin/sh
# Run by the nginx image at start-up: keeps the contact form mailer running next to nginx.
(
  while true; do
    su nginx -s /bin/sh -c 'LD_LIBRARY_PATH=/opt/mail/lib exec /opt/mail/bin/node /opt/mail/mail.mjs'
    echo '[mail] Stopped; restarting in 5 seconds.' >&2
    sleep 5
  done
) &
