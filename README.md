# Atomium

[![Build status](https://dev.azure.com/github/Atomium/_apis/build/status/Atomium%20Production%20Branches?branchName=master)](https://dev.azure.com/github/Atomium/_build/latest?definitionId=32&branchName=master)

> Atomium and all repositories under Atomium will be archived on December 15, 2022. Learn more in our [official announcement](https://github.blog/2022-06-08-sunsetting-atom/)

Atomium is a hackable text editor for the 21st century, built on [Electron](https://github.com/electron/electron), and based on everything we love about our favorite editors. We designed it to be deeply customizable, but still approachable using the default configuration.

![Atomium](https://user-images.githubusercontent.com/378023/49132477-f4b77680-f31f-11e8-8357-ac6491761c6c.png)

![Atomium Screenshot](https://user-images.githubusercontent.com/378023/49132478-f4b77680-f31f-11e8-9e10-e8454d8d9b7e.png)

Visit [atomium.app](https://atomium.app) to learn more or visit the [Atomium forum](https://github.com/atom/atom/discussions).

Follow [@AtomiumEditor](https://twitter.com/atomeditor) on Twitter for important
announcements.

This project adheres to the Contributor Covenant [code of conduct](CODE_OF_CONDUCT.md).
By participating, you are expected to uphold this code. Please report unacceptable behavior to atom@github.com.

## Documentation

If you want to read about using Atomium or developing packages in Atomium, the [Atomium Flight Manual](https://flight-manual.atomium.app) is free and available online. You can find the source to the manual in [atom/flight-manual.atomium.app](https://github.com/atom/flight-manual.atomium.app).

The [API reference](https://atomium.app/docs/api) for developing packages is also documented on Atomium.app.

## Installing

### Prerequisites
- [Git](https://git-scm.com)

### macOS

Download the latest [Atomium release](https://github.com/atom/atom/releases/latest).

Atomium will automatically update when a new release is available.

### Windows

Download the latest [Atomium installer](https://github.com/atom/atom/releases/latest). `AtomiumSetup.exe` is 32-bit. For 64-bit systems, download `AtomiumSetup-x64.exe`.

Atomium will automatically update when a new release is available.

You can also download `atomium-windows.zip` (32-bit) or `atomium-x64-windows.zip` (64-bit) from the [releases page](https://github.com/atom/atom/releases/latest).
The `.zip` version will not automatically update.

Using [Chocolatey](https://chocolatey.org)? Run `cinst Atomium` to install the latest version of Atomium.

### Linux

Atomium is only available for 64-bit Linux systems.

Configure your distribution's package manager to install and update Atomium by following the [Linux installation instructions](https://flight-manual.atomium.app/getting-started/sections/installing-atomium/#platform-linux) in the Flight Manual.  You will also find instructions on how to install Atomium's official Linux packages without using a package repository, though you will not get automatic updates after installing Atomium this way.

#### Archive extraction

An archive is available for people who don't want to install `atomium` as root.

This version enables you to install multiple Atomium versions in parallel. It has been built on Ubuntu 64-bit,
but should be compatible with other Linux distributions.

1. Install dependencies (on Ubuntu):
```sh
sudo apt install git libasound2 libcurl4 libgbm1 libgcrypt20 libgtk-3-0 libnotify4 libnss3 libglib2.0-bin xdg-utils libx11-xcb1 libxcb-dri3-0 libxss1 libxtst6 libxkbfile1
```
2. Download `atomium-amd64.tar.gz` from the [Atomium releases page](https://github.com/atom/atom/releases/latest).
3. Run `tar xf atomium-amd64.tar.gz` in the directory where you want to extract the Atomium folder.
4. Launch Atomium using the installed `atomium` command from the newly extracted directory.

The Linux version does not currently automatically update so you will need to
repeat these steps to upgrade to future releases.

## Building

* [Linux](https://flight-manual.atomium.app/hacking-atomium/sections/hacking-on-atomium-core/#platform-linux)
* [macOS](https://flight-manual.atomium.app/hacking-atomium/sections/hacking-on-atomium-core/#platform-mac)
* [Windows](https://flight-manual.atomium.app/hacking-atomium/sections/hacking-on-atomium-core/#platform-windows)

## Discussion

* Discuss Atomium on [GitHub Discussions](https://github.com/atom/atom/discussions)

## License

[MIT](https://github.com/atom/atom/blob/master/LICENSE.md)

When using the Atomium or other GitHub logos, be sure to follow the [GitHub logo guidelines](https://github.com/logos).
