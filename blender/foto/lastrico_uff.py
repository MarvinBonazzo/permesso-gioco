"""Lastricato del piazzale e della piazza: lastroni di macigno in filari, 6 x 12 m, si affianca da ogni lato -> .cache/tex/strada_uff.png"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lastrico import *
P = 342; W, H = 6.0, 12.0; S = (-.478, .788, .387)
a, z, _ = lastre(W, H, P, .6, (.9, 1.7), 0, 21, 20, giunto=.010, tono=(.335, .325, .30), ciclo=True); a = a * ombra(z, P, S, .7)[..., None]
t = cv2.resize(a.astype(np.float32), (2048, 4096), interpolation=cv2.INTER_AREA); scrivi('.cache/tex/strada_uff.png', srgb(t)[..., ::-1].astype(np.uint8)); u = np.concatenate([t[:2048], t[:2048]], 1); scrivi('shots/orto/strada_uff.jpg', srgb(cv2.resize(u, (900, 450), interpolation=cv2.INTER_AREA))[..., ::-1].astype(np.uint8)); print(t.shape)
