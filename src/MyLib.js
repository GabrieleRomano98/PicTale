import { useEffect, useState } from 'react';

function Spinner(props) {
  const [visible, setVisible] = useState(props.waiting);
  useEffect(() => {
    if(!props.waiting) {
      setTimeout(() => setVisible(false), 300);
      return;
    } else {
      setVisible(true);
    }
  }, [props.waiting]);
  const style = {
    opacity: props.waiting ? 1 : 0,
    zIndex: visible ? 1 : -1,
    ...props.style
  };
  const classname = "loader " + (props.dark ? "loader-dark" : "");
  return <span className={classname} style={style}></span>;
}

function Button(props) {
  const [isDown, setDown] = useState(false);
  const buttonStyle= {
    background: props.disabled ? '#abababff' : `linear-gradient(90deg, ${props.color[0]} 30%, ${props.color[1]} 70%)`,
    boxShadow: !props.disabled && `${isDown ? 'inset' : ''} 2px 2px 5px rgba(0, 0, 0, 0.5)`,
    color: props.waiting ? "transparent" : (props.dark || props.disabled ? 'white' : 'black'),
    ...props.style
  };
  const classname = "my-button " + (props.className ?? "");
  return <div className='loading'>
    <Spinner waiting={props.waiting} dark={props.dark} />
    <div style={buttonStyle} className={classname}
        onClick={() => !props.disabled && props.onClick()} 
        onTouchStart={() => !props.disabled && setDown(true)}
        onTouchEnd={() => !props.disabled && setDown(false)}>
    {props.text}</div>
  </div>;
}

function Alert(props) {
  const [visible, setVisible] = useState(props.show);
  useEffect(() => {
    if(!props.show) {
      setTimeout(() => {
        setVisible(false);
      }, 500);
    } else {
      setVisible(true);
    }
  }, [props.show]);

  const style = props.style ?? {};
  const defaultStyle = {
    ...style,
    zIndex: visible ? 10 : -1,
    opacity: props.show ? 1 : 0,
    color: props.dark ? 'white' : 'black',
    backgroundColor: props.color
  };
  return  <div  className='alert'
                style={defaultStyle}>
                {props.text}
          </div>;
}

export { Button, Spinner, Alert };