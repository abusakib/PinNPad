PinNPad default Altium libraries

Put these two files here before building the installer:

  PinNPad.SchLib
  PinNPad.PcbLib

The installer copies them into the user's library folder when the user chooses
"PinNPad default libraries". A library that already exists in that folder is never
overwritten, and uninstalling PinNPad does not delete it.
