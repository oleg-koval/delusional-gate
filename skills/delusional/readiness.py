#!/usr/bin/env python3
"""Format the readiness label from the four rubric observations."""

import argparse


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("points", type=int, nargs=4, choices=range(0, 26, 5))
    points = parser.parse_args().points
    score = sum(points)
    print(f"Run · {score}/100 readiness")
    if score < 80:
        print("Recommend Regenerate.")


if __name__ == "__main__":
    main()
