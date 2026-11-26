# copy any files that have changed
rsync --dry-run -avhu --exclude .git/ --exclude .gitignore --exclude LICENSE --exclude README.md ./ ../../html/shed-earth/

# set ownership
sudo chown -R www-data:www-data ../../html/shed-earth/

# set permissions
find ../../html/shed-earth/ -type d -exec chmod 750 {} +
find ../../html/shed-earth/ -type f -exec chmod 640 {} +
