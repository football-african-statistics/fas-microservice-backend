#!/bin/bash

if swapon --show | grep -q "/swapfile"; then
    echo "Swapfile already exists."
else
    echo "Adding 2gb swap..."

    sudo fallocate -l 2G /swapfile
    sudo chmod 600 /swapfile
    sudo mkswap /swapfile
    sudo swapon /swapfile


    echo "/swapfile none swap sw 0 0" | sudo tee -a /etc/fstab
fi
