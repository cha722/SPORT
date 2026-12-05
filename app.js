
// ORIGINAL 20 QR CODES

const qrBits = [
  "f9Y/KAh2ad0uo9t1dYOo4F/1B/AAVQ4pJxjIU3xKIhh1NQFW/R/bDMIlXWm6S0h1VdYgov1XTQE=",
  "f8c/SAp2Sd2uqNt1dYOa4F/1B8gA0e0TdsM6K6ffcAxOpwHi0N9sCeJsXU2zi5N3MY0gMfkX3wE=",
  "f9Y/KAl2cd0urtt1dYOs4F/1B/AAVQwpxhi8U3wVoDhONQFa/R/bDOIlXW+6S0h1XdYgov03TQE=",
  "f8A/KAp2Fd2uottFdYOU4F/1BzgAQWlOled3X7tCPu/klwEm4J+rCDLaXa6ri5906fwg//oXUQA=",
  "f94/aAl2Wd0uqdt1dYOg4F/1B/AAVQoptxg0V/yUIVgHPQFe/R/bDOIlXW+6S0h1RdYgo/0XTQE=",
  "f9U/SAt2ad2ur9s1dYOa4F/1B+gA0etTZcNWO6fdsrw+pwHq0F9tCcJsXU2yC4N3KYkg8vk35wE=",
  "f84/aAp2Vd2uq9tFdYOc4F/1BwgAQW+Ow+fXX7sdvQ+vnwEq4B+rCBLaXa6qi4904fggPPoXaQA=",
  "f9c/aAl2Wd2urNuldIO04F/1B9gA7Vya9d9RJ+DXZXk9KQCWzN/HCwpUXXK8qyl1VZUgEfEXsgA=",
  "f8o/SAp2fd2ur9tVdYOW4F/1BxgAfcgHUd9dWzuYfQ89IQAq4R+rCCpUXa+q6590TZUgfPo3aQA=",
  "f9g/aAl2Md0up9t1dYOk4F/1B8AAVQrpkBgcU3xKI9gFPQFW/Z/bDMIlXW+7S1h1VdIgYf03dQE=",
  "f8g/aAt2Yd0uoNs1dYOk4F/1B+AAVQoJ5Ri0UXxHI6gvNQFa/R/aDNIlXW+6i3h1XdQg4f1XdQE=",
  "f9w/aAp2Kd0uqdt1dYOg4F/1B/AAVQyJ0RjwRfyb45hdNQFa/R/bDNIlXW+6C3h1VdQg4P1XdQE=",
  "f80/CAl2Ed2ur9t1dYOW4F/1B8gA0e2zYcN2PSdRM6xdpwHi0N9sCdJsXU2zy6N3OY8gc/l35wE=",
  "f98/SAt2Ld0uq9vFdYO64F/1B6AAxYDU9U3R61ZPN12+lwEK6N9xDoJwXcSwSy105f4gtPjX3wE=",
  "f8U/SAl2Od2uqNt1dYOa4F/1B8gA0euzEMP+OafQsswUrwHm0N9sCdJsXU2zy6N3IY8gcvlX5wE=",
  "f8o/aAt2Pd2uqdsldYOQ4F/1BzgAQW1uIufjWbuOfr+unwEq4J+rCALaXaiqS590+fog/PpXaQA=",
  "f98/SAh2Rd0uqtuldYO24F/1B6AAxYZUtE19+9ZSto3cnwEK6N9xDqJwXcSxyx109fog9fiX3wE=",
  "f8U/SAp2Ud2uqdsVdYOW4F/1B8gA0e0zUcNSKSfNMxx2pwHm0N9sCfJsXU2yS5N3MYsgM/kX5wE=",
  "f9k/CAp2Kd2uqttVdYOa4F/1B9gA0e+z9cPqOSfP8Gx2rwHu0N9tCdJsXUuyy5N3KYsgM/lX5wE=",
  "f8M/CAh2Pd0uqdvldYO64F/1B7AAxYTUEE3F69ZQdf3clwEC6N9wDoJwXcKxSx107fog9fjX3wE="
];

const QR = Object.fromEntries(
  TEAMS.map((t, k) => {
    const b = atob(qrBits[k]);
    const path = [];

    for (let i = 0; i < 441; i++) {
      if (b.charCodeAt(i >> 3) & (1 << (i & 7))) {
        path.push(
          `M${i % 21 + 4},${Math.floor(i / 21) + 4}h1v1h-1z`
        );
      }
    }

    return [t, [29, path.join(" ")]];
  })
);
