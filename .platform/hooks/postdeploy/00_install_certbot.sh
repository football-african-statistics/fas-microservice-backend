#!/bin/bash
# Ensure Python3 and augeas-libs are installed for Certbot
sudo dnf install -y python3 augeas-libs

# Create a virtual environment for Certbot
python3 -m venv /opt/certbot

# Upgrade pip in the virtual environment
/opt/certbot/bin/pip install --upgrade pip
