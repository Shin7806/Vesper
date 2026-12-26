"""Component placement shared by the Blender build and the circuit artwork."""
# Annular logic board, in the local frame of each of the 24 channels (radius, tangent) in mm.
DRIVER_R = 61.5
CAPS = ((55.6, 4.4), (57.4, 4.4), (55.6, -4.4), (66.4, 4.2), (68.2, 4.2), (66.4, -4.2))
INDUCTOR = (0, 2, 4, 6, 8, 10)
ELECTROLYTIC = (1, 5, 7, 11)

# Base board, x and y in mm from its centre. Each entry: x, y, width, height.
BOARD = (100, 78)
SHIELDS = ((-29, 12, 30, 26), (20, 20, 24, 20))
PROCESSOR = (-3, -14, 15, 15)
MEMORY = ((-23, -17, 9, 12), (14, -17, 9, 12))
REGULATORS = ((36, -8, 6, 6), (36, -20, 6, 6), (36, 4, 6, 6))
INDUCTORS = ((45, -8, 6, 6), (45, -20, 6, 6), (45, 4, 6, 6))
CANS = ((-42, -14, 4), (-42, -24, 4), (43, 17, 4), (43, 27, 4))
SMALL = [(-12+i*2.4, -26, 1) for i in range(9)]+[(-12+i*2.4, -3, 1) for i in range(9)] + \
        [(-34, -10-i*2.4, 0) for i in range(6)]+[(23, -9-i*2.4, 0) for i in range(7)]+[(30, -8-i*2.2, 0) for i in range(9)] + \
        [(-10+i*2.4, 6, 1) for i in range(6)]
