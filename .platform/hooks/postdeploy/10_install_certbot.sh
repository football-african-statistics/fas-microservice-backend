#!/bin/bash
# Update packages
sudo dnf update -y

# Install Certbot and Certbot Nginx plugin in the virtual environment
/opt/certbot/bin/pip install certbot certbot-nginx

# Install certbot-nginx via yum as a backup
sudo yum install -y certbot-nginx

# Create symlink for certbot if it doesn’t already exist
if [ ! -L /usr/bin/certbot ]; then
  sudo ln -s /opt/certbot/bin/certbot /usr/bin/certbot
fi
