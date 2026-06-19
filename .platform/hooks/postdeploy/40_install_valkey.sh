#!/bin/bash


echo "Installing valkey cli."

sudo dnf update -y
sudo dnf install epel-release -y
sudo dnf install valkey -y
