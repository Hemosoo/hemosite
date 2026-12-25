from kit import *
def common(*names):
    D = dict(
        brick=lambda: mat('brick', 'red_brick_03', color=(1.05, .92, .86), sat=.9),
        lime=lambda: mat('lime', 'plastered_wall_02', color=(.86, .77, .62), rough=.82, nor=.5, scale=1.2),
        limeblock=lambda: mat('limeblock', 'plaster_brick_pattern', color=(1.0, .97, .9), rough=.85),
        slate=lambda: mat('slate', 'grey_roof_tiles_02', color=(.8, .82, .88)),
        walk=lambda: mat('walk', 'herringbone_brick', color=(1.35, 1.1, 1.0)),
        pave=lambda: mat('pave', 'concrete_pavers_02', color=(.72, .74, .78), sat=.3),
        soil=lambda: mat('soil', 'forest_ground_04', color=(.8, .75, .6)),
        bark=lambda: mat('bark', 'bark_brown_02', scale=.7),
        iron=lambda: mat('iron', color='#15171a', rough=.42, metal=.6),
        lead=lambda: mat('lead', color='#2b2c2e', rough=.5, metal=.7),
        oakd=lambda: mat('oakd', 'dark_wooden_planks', color=(.75, .6, .5)),
        brass=lambda: mat('brass', color='#b08a4a', rough=.28, metal=1),
        steel=lambda: mat('steel', color='#a9adb2', rough=.3, metal=1),
        blacksteel=lambda: mat('blacksteel', color='#191b1e', rough=.45, metal=.5),
        walnut=lambda: mat('walnut', 'black_walnut_veneer_02', color=(.42, .24, .15), rough=.38, coat=.3),
        conc=lambda: mat('conc', 'brushed_concrete', color=(1.25, 1.25, 1.28)),
        plaster=lambda: mat('plaster', 'painted_plaster_wall', color=(1.0, .98, .95)),
        rubber=lambda: mat('rubber', color='#101113', rough=.75),
        white=lambda: mat('white', color='#e8e6e1', rough=.55),
    )
    for n in names: D[n]()
