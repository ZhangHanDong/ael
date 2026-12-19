git -c commit.gpgSign=false -c user.name=Reader -c user.email=reader@example.invalid \
  commit -qm 'Count the pilot inside the approved total'
ael check --strict
