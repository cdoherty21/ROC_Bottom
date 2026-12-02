"""Conservative single-plane and gable roof fits to measured LiDAR samples."""
import math

def evaluate(profile,x,y):
    ox,oy=profile["origin"]; dx,dy=x-ox,y-oy
    a,b,c=profile["plane"]
    z=c+a*dx+b*dy
    if profile.get("hinge"):
        nx,ny,ridge,coef=profile["hinge"]
        z+=coef*abs(dx*nx+dy*ny-ridge)
    return z

def fit(x,y,z,base):
    import numpy as np
    x,y,z=(np.asarray(v,dtype=float).ravel() for v in (x,y,z))
    good=np.isfinite(x)&np.isfinite(y)&np.isfinite(z)&(z>=base+2.4)
    x,y,z=x[good],y[good],z[good]
    if len(z)<14 or np.ptp(z)<.9:
        return None
    ox,oy=float(x.mean()),float(y.mean());dx,dy=x-ox,y-oy
    if min(np.ptp(dx),np.ptp(dy))<3:
        return None
    target=np.column_stack((dx,dy,np.ones(len(z))))
    train=np.arange(len(z))%4!=0;check=~train
    if train.sum()<10 or check.sum()<3:
        return None
    baseline=float(np.sqrt(np.mean((z[check]-np.median(z[train]))**2)))
    if baseline<.5:
        return None
    possibilities=[(target,None)]
    # Candidate ridges on the footprint sample's two principal axes.
    cov=np.cov(np.column_stack((dx,dy)),rowvar=False)
    _,axes=np.linalg.eigh(cov)
    for nx,ny in axes.T:
        along=nx*dx+ny*dy
        for ridge in np.quantile(along,[.35,.5,.65]):
            term=np.abs(along-ridge)
            possibilities.append((np.column_stack((target,term)),(float(nx),float(ny),float(ridge))))
    best=None
    for design,hinge in possibilities:
        coef=np.linalg.lstsq(design[train],z[train],rcond=None)[0]
        if hinge is not None and not -1.6<=coef[3]<=-.12:continue
        if math.hypot(coef[0],coef[1])>1.2:continue
        if hinge is None and math.hypot(coef[0],coef[1])<.09:continue
        residual=design[check]@coef-z[check]
        error=float(np.sqrt(np.mean(residual**2)))
        # Prefer simpler planes unless the extra gable parameter improves holdout fit.
        score=error+(0.12 if hinge else 0)
        if error>.8 or error>baseline*.65:continue
        if best is None or score<best[0]:best=(score,design,hinge,error)
    if best is None:return None
    _,design,hinge,error=best
    coef=np.linalg.lstsq(design,z,rcond=None)[0]
    predicted=design@coef
    if predicted.min()<base+2 or predicted.max()>z.max()+1.0:return None
    result={"origin":[round(ox,3),round(oy,3)],
            "plane":[round(float(v),5) for v in coef[:3]],
            "kind":"gable" if hinge else "plane","sample_count":len(z),
            "holdout_rmse_m":round(error,2),"status":"LiDAR-derived fit; roof geometry estimate"}
    if hinge:result["hinge"]=[*hinge,round(float(coef[3]),5)]
    return result
